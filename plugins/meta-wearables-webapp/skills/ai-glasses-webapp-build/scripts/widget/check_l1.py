# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.
#
# This source code is licensed under the BSD-style license found in the
# LICENSE file in the root directory of this source tree.

"""Validate an L1 Widget card fragment against the glasses render contract.

The glasses do not run a browser for L1. They translate the HTML fragment into
native components, and anything the translator does not recognise is dropped
silently -- no error, no warning, just a card that renders half-empty. This
script encodes what survives, so drift is caught before the widget ships.

Usage:
    python3 check_l1.py card.html --archetype fact-rows
    python3 check_l1.py empty.html --archetype fact-rows --state empty
    my-render-command | python3 check_l1.py --archetype short-list
    python3 check_l1.py card.html --archetype alert --json
    python3 check_l1.py --selftest

Exit code is 0 when there are no errors, 1 otherwise. Warnings do not fail the
run unless --strict is passed.

Pure standard library. No dependencies, no network, no writes.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections.abc import Iterator
from html.parser import HTMLParser

# --------------------------------------------------------------------------
# The contract. Every constant here mirrors what the native renderer accepts.
# --------------------------------------------------------------------------

# Tags with a real handler. Anything else falls through to plain text at best.
SUPPORTED_TAGS = {
    "div",
    "span",
    "p",
    "b",
    "strong",
    "i",
    "em",
    "br",
    "hr",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "img",
    "svg",
    "line",
    "rect",
    "circle",
    "polyline",
    "text",
}

# Tags that are dropped outright. Listing them separately gives a better message
# than "unknown tag" -- these are the ones people reach for by habit.
DROPPED_TAGS = {
    "table": "tables are dropped; use rows of label/value spans",
    "thead": "tables are dropped; use rows of label/value spans",
    "tbody": "tables are dropped; use rows of label/value spans",
    "tr": "tables are dropped; use rows of label/value spans",
    "td": "tables are dropped; use rows of label/value spans",
    "th": "tables are dropped; use rows of label/value spans",
    "ul": "lists are dropped; use one div.row per item",
    "ol": "lists are dropped; use one div.row per item",
    "li": "lists are dropped; use one div.row per item",
    "script": "no JavaScript runs in L1; render the values server-side",
    "style": "stylesheets are stripped; use the class vocabulary",
    "link": "external CSS is stripped; use the class vocabulary",
    "form": "L1 is not interactive; move input to L2",
    "input": "L1 is not interactive; move input to L2",
    "select": "L1 is not interactive; move input to L2",
    "textarea": "L1 is not interactive; move input to L2",
    "button": "L1 is not interactive; the whole card taps through to L2",
    "iframe": "not rendered",
    "canvas": "not rendered",
    "video": "not rendered; move media to L2",
    "audio": "not rendered; move media to L2",
    "a": "links are not rendered as links; the whole card taps through to L2",
}

LAYOUT_CLASSES = {"row", "col"}
TYPE_CLASSES = {"tl", "tp", "ts", "ta"}
STATE_CLASSES = {"pos", "neg", "warn"}
BADGE_CLASSES = {"badge", "bg-pos", "bg-neg", "bg-warn"}
ICON_CLASSES = {"icon"}
ALLOWED_CLASSES = (
    LAYOUT_CLASSES | TYPE_CLASSES | STATE_CLASSES | BADGE_CLASSES | ICON_CLASSES
)

# The card frame -- background, corner radius, inset, focus glow -- is drawn by
# the system around the fragment. A .card inside it double-chromes the card.
BANNED_CLASSES = {
    "card": "the system already draws the card frame; a .card inside doubles the padding and border",
}

# The design-system type scale on glasses, in sp. This is the scale the first-party
# cards are built from -- 22 for row text, 24 for a card header, 32 for a hero value.
#
# It is NOT the renderer's own scale. The renderer defaults everything to a smaller
# set (32/24/18/16/15): a plain span lands at 16sp where the first-party cards use 22,
# and it reaches those defaults by loading the 32sp house appearance and then shrinking
# it. Left alone, every external card comes out about a third too small. So sizes are
# stated explicitly here rather than inherited.
ALLOWED_FONT_SIZES = {22, 24, 32, 36, 40}

# The two classes that land on a design-system size by themselves, so text carrying
# one needs no explicit size.
SIZED_CLASSES = {"tp": 24, "tl": 32}

# Tags with a hard-coded size off the scale. The renderer does not apply inline styles
# to these, so the size cannot be corrected -- they have to be replaced.
OFF_SCALE_TAGS = {
    "b": 'renders at 18sp; use class="tp" for a header or font-size for body text',
    "strong": 'renders at 18sp; use class="tp" for a header or font-size for body text',
    "i": "renders at 16sp and is not italicised; use plain text",
    "em": "renders at 16sp and is not emphasised; use plain text",
    "h3": 'renders at 18sp; use class="tp" (24sp)',
    "h4": 'renders at 16sp; use class="tp" (24sp) or font-size:22px',
    "h5": 'renders at 16sp; use class="tp" (24sp) or font-size:22px',
    "h6": 'renders at 16sp; use class="tp" (24sp) or font-size:22px',
}

# Semantic colours. Prefer the classes -- these are accepted so that a value
# copied from the reference patterns does not fail, not as an invitation.
ALLOWED_TEXT_COLORS = {
    "#ffffff",  # primary
    "#b3ffffff",  # secondary
    "#78beff",  # accent
    "#1ea920",  # positive
    "#ff5668",  # negative
    "#f88617",  # warning
}

# Outside the progress and trend patterns, these are the only inline properties
# worth writing. Spacing is deliberately absent: the renderer already puts 8dp
# between stacked elements and 12dp between elements in a row, and that shared
# rhythm is what makes cards from different apps line up.
ALLOWED_STYLE_PROPS = {
    "font-size",
    "font-weight",
    "color",
    "text-align",
    "flex",
    "display",
    "flex-direction",
    "justify-content",
    "align-items",
    "gap",
    "grid-template-columns",
    "width",
    "height",
    "background",
    "border-radius",
    "padding",
    "border-left",
    "border-top",
    "opacity",
}

SURFACE_STYLE_PROPS = {"background", "border-radius", "padding", "border-left"}
ALLOWED_GAPS = {4, 8, 12}
ALLOWED_SURFACE_COLORS = ALLOWED_TEXT_COLORS | {
    "#33ffffff",
    "#1fffffff",
}

# The only spacing value an author may write. Twice the renderer's COL_GAP.
ENTRY_GAP = "16px"
HEADER_GAP = "8px"

# Classes an entry's last line can carry: dimmed metadata, or a coloured metric.
ENTRY_TRAILING_CLASSES = {"ts", "pos", "neg", "warn"}

STYLE_PROP_HINTS = {
    "margin": "spacing is automatic (8dp stacked, 12dp in a row); remove it",
    "margin-top": "the renderer overwrites this, so it does nothing; to separate grouped "
    "entries put margin-bottom:16px on the preceding entry's trailing span",
    "margin-bottom": "spacing is automatic (0dp top-level, 8dp in a col, 12dp in a row); "
    "use margin-bottom:8px on the header or 16px on a grouped entry's trailing line",
    "margin-left": "spacing is automatic (8dp stacked, 12dp in a row); remove it",
    "margin-right": "spacing is automatic (8dp stacked, 12dp in a row); remove it",
    "padding": "the system owns the card inset; remove it",
    "gap": "row spacing is automatic (12dp); remove it",
    "background": "the system owns the card surface; use state classes for emphasis",
    "background-color": "the system owns the card surface; use state classes for emphasis",
    "border": "the system owns the card border",
    "border-radius": "the system owns the corner radius",
    "display": 'use class="row" or class="col" instead',
    "justify-content": "put flex:1 on both cells and text-align:right on the trailing one",
    "align-items": "rows already centre their contents vertically",
    "position": "not rendered",
    "transform": "not rendered",
    "animation": "not rendered; L1 is a still image of the current state",
    "transition": "not rendered; L1 is a still image of the current state",
    "float": "not rendered",
    "grid-template-columns": "grid is dropped; use rows",
    "width": "let content size itself, or use flex:1",
    "height": "let content size itself",
    "opacity": 'use class="ts" for secondary emphasis',
    "line-height": "not applied",
    "font-family": "the system font is fixed",
    "letter-spacing": "not applied",
    "text-transform": "not applied; write the text as it should read",
}

# Characters CONFIRMED to render in the device font. This is not a menu to choose
# from -- pick whatever character best matches the icon you chose, from anywhere in
# Unicode. This set only records what has been proven, so the checker can stay quiet
# about those and flag the rest as unproven rather than wrong.
#
# The device font (optimistic-iris-*) is a system font, not a file in this repo, so
# its coverage cannot be read statically -- it can only be confirmed by rendering on
# device. Add characters here as they are confirmed; nothing is blocked in the meantime.
CONFIRMED_GLYPHS = {
    "✈": "&#9992;",  # airplane
    "✓": "&#10003;",  # check
    "✖": "&#10006;",  # cross
    "●": "&#9679;",  # filled circle
    "▲": "&#9650;",  # up triangle
    "▼": "&#9660;",  # down triangle
    "◆": "&#9670;",  # diamond
    "■": "&#9632;",  # square
    "★": "&#9733;",  # star
    "☀": "&#9728;",  # sun
    "☁": "&#9729;",  # cloud
    "⚑": "&#9873;",  # flag
    "⚠": "&#9888;",  # warning
    "⌚": "&#8986;",  # watch
    "⏱": "&#9201;",  # stopwatch
    "⌂": "&#8962;",  # house
    "≡": "&#8801;",  # list
    "↻": "&#8635;",  # refresh
    "↔": "&#8596;",  # exchange
    "✦": "&#10022;",  # spark
    "•": "&#8226;",  # bullet — leading marker for notes/captures lists
    "–": "&#8211;",  # en dash — neutral leading marker
}

# Glyphs that read as controls. L1 is not interactive — nothing on the card can be
# tapped except the card itself, which opens L2 — so a checkbox or a play button is
# an affordance that lies. Banned everywhere, not just in the header.
CONTROL_GLYPHS = {
    "☐": "an empty checkbox invites a tap that cannot happen",
    "☑": "a ticked checkbox invites a tap that cannot happen",
    "☒": "a checkbox invites a tap that cannot happen",
    "▢": "a checkbox invites a tap that cannot happen",
    "◻": "a checkbox invites a tap that cannot happen",
    "✅": "multicolour, and reads as a control",
    "▶": "a play button invites a tap that cannot happen",
    "⏸": "a pause button invites a tap that cannot happen",
    "⏯": "a transport control invites a tap that cannot happen",
}

# Matches the 24dp icon box in the first-party card header.
# Icon names come from the bundled catalog in references/widget/icons.md. Read at first use
# rather than embedded, so the two can never drift apart.
ICON_NAME_RE = re.compile(r"^[a-z0-9_]+_(filled|outline)_(24|32)$")
_ICON_CACHE: set[str] | None = None


def known_icons() -> set[str]:
    """Icon names from references/widget/icons.md; empty set if the reference is unavailable."""
    global _ICON_CACHE
    if _ICON_CACHE is None:
        ref = os.path.join(
            os.path.dirname(os.path.abspath(__file__)),
            "..",
            "..",
            "references",
            "widget",
            "icons.md",
        )
        try:
            with open(ref, encoding="utf-8") as handle:
                _ICON_CACHE = set(
                    re.findall(r"^\| `([a-z0-9_]+)` \|", handle.read(), re.M)
                )
        except OSError:
            _ICON_CACHE = set()
    return _ICON_CACHE


HEADER_GLYPH_SIZE = 24
HEADER_TITLE_CLASS = "tp"
HEADER_TITLE_MAX_WORDS = 3
HEADER_TITLE_MAX_CHARS = 22

# Content units allowed after the header, per archetype. A unit is one visual
# line or one primitive: a row, a stacked text line, or a progress bar.
ARCHETYPE_LIMITS = {
    "one-value": {"min": 1, "max": 3},
    "progress": {"min": 2, "max": 6},
    # 6 fits three two-line entries; short_list_max() drops it to 4 for plain
    # rows. PROVISIONAL -- no six-unit card has been checked on device yet.
    "short-list": {"min": 1, "max": 6},
    "fact-rows": {"min": 2, "max": 4},
    "alert": {"min": 1, "max": 3},
    "trend": {"min": 2, "max": 3},
    "custom": {"min": 1, "max": 5},
}
ARCHETYPES = sorted(ARCHETYPE_LIMITS)

# Characters that fit on one line before wrapping, at the 22sp row size.
#
# To settle this: deploy a card with a row of exactly 32 characters and one of 36,
# look at it on device, and set the value to the last width that does not wrap.
# Two minutes, and it can be done alongside any other on-device check.
#
# A 40-character two-cell row is a conservative review threshold at the 600dp target.
# Width depends on glyphs, so this remains a warning rather than an error; the native
# render is authoritative.
#
# Keep this in step with the figure quoted in references/render-contract.md -- the
# authoring agent reads the doc, not this file.
ROW_CHAR_BUDGET = 40

# The card's real ceiling, in rendered lines rather than units. A unit is one
# element; a wrapped question is one unit and three lines, which is how a card
# passes the density check and still overruns the panel.
MAX_RENDERED_LINES = 6


VOID_TAGS = {"br", "hr", "img", "input", "link", "meta"}

PCT_RE = re.compile(r"^\s*([\d.]+)\s*%\s*$")
PX_RE = re.compile(r"^\s*(\d+)\s*px\s*$")
RELATIVE_TIME_PATTERNS = (
    re.compile(
        r"\b(?:today|tonight|tomorrow|yesterday|this\s+(?:morning|afternoon|evening))\b",
        re.I,
    ),
    re.compile(
        r"\b(?:in|after)\s+\d+\s*(?:m|min|mins|minutes|h|hr|hrs|hours)\b",
        re.I,
    ),
    re.compile(
        r"\b\d+\s*(?:m|min|mins|minutes|h|hr|hrs|hours)\s+"
        r"(?:ago|left|remaining|elapsed|active)\b",
        re.I,
    ),
    re.compile(
        r"\b(?:next|then)\s+\d+\s*(?:m|min|mins|minutes|h|hr|hrs|hours)\b",
        re.I,
    ),
    re.compile(r"\b\d+\s*[-–—]\s*\d+\s*(?:m|min|mins|minutes)\b", re.I),
)


# --------------------------------------------------------------------------
# Tiny DOM
# --------------------------------------------------------------------------


class Node:
    __slots__ = ("tag", "attrs", "children", "parent", "line", "text")

    def __init__(
        self,
        tag: str,
        attrs: dict[str, str] | None = None,
        line: int = 0,
        parent: "Node | None" = None,
    ) -> None:
        self.tag = tag
        self.attrs = attrs or {}
        self.children: list["Node"] = []
        self.parent = parent
        self.line = line
        self.text = ""

    @property
    def classes(self) -> set[str]:
        return set(self.attrs.get("class", "").split())

    @property
    def style(self) -> dict[str, str]:
        """Inline style as an ordered {prop: value} dict, lowercased keys."""
        out = {}
        for chunk in self.attrs.get("style", "").split(";"):
            if ":" not in chunk:
                continue
            prop, _, value = chunk.partition(":")
            out[prop.strip().lower()] = value.strip()
        return out

    @property
    def elements(self) -> list["Node"]:
        return [c for c in self.children if isinstance(c, Node)]

    def all_text(self) -> str:
        parts = [self.text.strip()] if self.text.strip() else []
        for child in self.elements:
            inner = child.all_text()
            if inner:
                parts.append(inner)
        return " ".join(parts)

    def walk(self) -> "Iterator[Node]":
        for child in self.elements:
            yield child
            yield from child.walk()


class FragmentParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.root = Node("#root")
        self.stack: list[Node] = [self.root]

    def handle_starttag(self, tag: str, attrs: list) -> None:
        node = Node(tag, dict(attrs), self.getpos()[0], self.stack[-1])
        self.stack[-1].children.append(node)
        if tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_startendtag(self, tag: str, attrs: list) -> None:
        node = Node(tag, dict(attrs), self.getpos()[0], self.stack[-1])
        self.stack[-1].children.append(node)

    def handle_endtag(self, tag: str) -> None:
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data: str) -> None:
        if data.strip():
            self.stack[-1].text += data


# --------------------------------------------------------------------------
# Findings
# --------------------------------------------------------------------------


class Report:
    def __init__(self, source: str) -> None:
        self.source = source
        self.findings: list[dict] = []

    def add(
        self, level: str, rule: str, line: int, message: str, hint: str | None = None
    ) -> None:
        self.findings.append(
            {
                "level": level,
                "rule": rule,
                "line": line,
                "message": message,
                "hint": hint,
            }
        )

    def error(
        self, rule: str, node: Node, message: str, hint: str | None = None
    ) -> None:
        self.add("error", rule, getattr(node, "line", 0), message, hint)

    def warn(
        self, rule: str, node: Node, message: str, hint: str | None = None
    ) -> None:
        self.add("warning", rule, getattr(node, "line", 0), message, hint)

    @property
    def errors(self) -> list[dict]:
        return [f for f in self.findings if f["level"] == "error"]

    @property
    def warnings(self) -> list[dict]:
        return [f for f in self.findings if f["level"] == "warning"]

    def rules_hit(self) -> list[str]:
        return sorted({f["rule"] for f in self.findings if f["level"] == "error"})

    def warnings_hit(self) -> list[str]:
        return sorted({f["rule"] for f in self.findings if f["level"] == "warning"})


# --------------------------------------------------------------------------
# Pattern detection -- the two primitives with their own inline-style budget
# --------------------------------------------------------------------------


def is_progress_bar(node: Node) -> bool:
    """Track div, 20px tall or less, with exactly one percentage-width fill."""
    if node.tag != "div":
        return False
    style = node.style
    height = PX_RE.match(style.get("height", ""))
    if not height or int(height.group(1)) > 20:
        return False
    if "background" not in style:
        return False
    kids = node.elements
    if len(kids) != 1:
        return False
    return bool(PCT_RE.match(kids[0].style.get("width", "")))


def is_trend_chart(node: Node) -> bool:
    """Bottom-aligned flex row of percentage-height bars."""
    if node.tag != "div":
        return False
    style = node.style
    if "flex" not in style.get("display", ""):
        return False
    if "flex-end" not in style.get("align-items", ""):
        return False
    if not PX_RE.match(style.get("height", "")):
        return False
    kids = node.elements
    return bool(kids) and all(PCT_RE.match(k.style.get("height", "")) for k in kids)


def in_exempt_pattern(node: Node) -> bool:
    cur = node
    while cur is not None and cur.tag != "#root":
        if is_progress_bar(cur) or is_trend_chart(cur):
            return True
        cur = cur.parent
    return False


def is_relationship_connector(node: Node) -> bool:
    """A zero-gap relationship axis: two thin line segments around an SVG glyph."""
    descendants = list(node.walk())
    line_segments = [
        child
        for child in descendants
        if child.tag == "div"
        and (height := PX_RE.match(child.style.get("height", "")))
        and 1 <= int(height.group(1)) <= 4
        and "background" in child.style
    ]
    return len(line_segments) >= 2 and any(child.tag == "svg" for child in descendants)


# --------------------------------------------------------------------------
# Rules
# --------------------------------------------------------------------------


def check_tags(root: Node, report: Report) -> None:
    for node in root.walk():
        if node.tag in ("html", "head", "body"):
            report.error(
                "L1-DOC-FULLPAGE",
                node,
                f"<{node.tag}> found: L1 is a fragment, not a page",
                "emit only the card markup, with no document wrapper",
            )
            continue
        if node.tag in DROPPED_TAGS:
            report.error(
                "L1-TAG-DROPPED",
                node,
                f"<{node.tag}> is dropped by the renderer",
                DROPPED_TAGS[node.tag],
            )
        elif node.tag in OFF_SCALE_TAGS:
            report.error(
                "L1-TAG-OFFSCALE",
                node,
                f"<{node.tag}> renders at a size off the design-system scale",
                OFF_SCALE_TAGS[node.tag],
            )
        elif node.tag not in SUPPORTED_TAGS:
            report.warn(
                "L1-TAG-UNKNOWN",
                node,
                f"<{node.tag}> has no handler and will render as plain text at best",
                "stick to div, span, p, b, h1-h6, hr, svg",
            )


def check_classes(root: Node, report: Report) -> None:
    for node in root.walk():
        for cls in sorted(node.classes):
            if cls in BANNED_CLASSES:
                report.error(
                    "L1-CLASS-CARD" if cls == "card" else "L1-CLASS-BANNED",
                    node,
                    f'class "{cls}" must not be used',
                    BANNED_CLASSES[cls],
                )
            elif cls not in ALLOWED_CLASSES:
                report.error(
                    "L1-CLASS-UNKNOWN",
                    node,
                    f'class "{cls}" means nothing to the renderer and is ignored',
                    "allowed: " + ", ".join(sorted(ALLOWED_CLASSES)),
                )


def is_entry_separator(node: Node, prop: str, value: str) -> bool:
    """The one spacing exception: the gap between grouped entries.

    Top-level elements get no automatic gap, a col's children get 8dp. So an
    entry's two lines are emitted as bare siblings (0dp, bound by proximity) and
    this margin separates one entry from the next.

    margin-bottom only: setTopMargin() runs after mapNode() in any container that
    spaces its children, and overwrites margin-top.

    Top-level only, deliberately. Nested, the same margin would space the lines
    *inside* an entry -- the opposite of the rule -- and every legal entry shape
    puts its last line at the top level anyway.
    """
    if prop != "margin-bottom" or value.strip() != ENTRY_GAP:
        return False
    if node.parent is None or node.parent.tag != "#root":
        return False
    is_trailing_line = node.tag == "span" and bool(
        node.classes & ENTRY_TRAILING_CLASSES
    )
    # A market entry splits its last line across two spans, so the margin lands
    # on their row. Gated on a trailing-line class so plain body rows stay barred.
    is_trailing_row = (
        node.tag == "div"
        and "row" in node.classes
        and any(c.classes & ENTRY_TRAILING_CLASSES for c in node.elements)
    )
    is_col_entry = node.tag == "div" and "col" in node.classes
    return is_trailing_line or is_trailing_row or is_col_entry


def is_header_separator(node: Node, prop: str, value: str) -> bool:
    """The standard 8dp separation between the identity row and body group."""
    return (
        prop == "margin-bottom"
        and value.strip() == HEADER_GAP
        and node.tag == "div"
        and "row" in node.classes
        and node.parent is not None
        and node.parent.tag == "#root"
        and bool(node.parent.elements)
        and node.parent.elements[0] is node
    )


def check_styles(root: Node, report: Report) -> None:
    for node in root.walk():
        if in_exempt_pattern(node) or is_progress_bar(node) or is_trend_chart(node):
            continue
        for prop, value in node.style.items():
            if is_entry_separator(node, prop, value) or is_header_separator(
                node, prop, value
            ):
                continue
            if prop not in ALLOWED_STYLE_PROPS:
                report.error(
                    "L1-STYLE-PROP",
                    node,
                    f'inline "{prop}" is not part of the L1 style vocabulary',
                    STYLE_PROP_HINTS.get(prop, "remove it; use the class vocabulary"),
                )
                continue
            if (
                prop in SURFACE_STYLE_PROPS
                and node.parent is not None
                and node.parent.tag == "#root"
            ):
                report.error(
                    "L1-STYLE-ROOT-SURFACE",
                    node,
                    f'inline "{prop}" would draw a second card surface at the root',
                    "use surfaces only on a small nested content group; the host owns the card",
                )
                continue
            check_style_value(node, prop, value, report)


def _check_text_style(prop: str, node: Node, value: str, report: Report) -> None:
    if prop == "font-size":
        match = PX_RE.match(value)
        size = int(match.group(1)) if match else None
        if size not in ALLOWED_FONT_SIZES:
            report.error(
                "L1-STYLE-FONTSIZE",
                node,
                f'font-size "{value}" is off the type scale',
                "allowed: " + ", ".join(f"{s}px" for s in sorted(ALLOWED_FONT_SIZES)),
            )
    elif prop == "color":
        if value.strip().lower() not in ALLOWED_TEXT_COLORS:
            report.error(
                "L1-STYLE-COLOR",
                node,
                f'colour "{value}" is not a semantic colour',
                'use class="ts" / "ta" / "pos" / "neg" / "warn" instead of a literal colour',
            )
    elif prop == "font-weight":
        if value.strip().lower() not in ("700", "bold"):
            report.error(
                "L1-STYLE-WEIGHT",
                node,
                f'font-weight "{value}" is not available',
                "only the regular and 700 faces exist; use 700 or <b>",
            )
    elif prop == "text-align":
        if value.strip().lower() not in ("right", "center"):
            report.error(
                "L1-STYLE-ALIGN",
                node,
                f'text-align "{value}" is ignored',
                "only right and center are applied",
            )


def check_style_value(node: Node, prop: str, value: str, report: Report) -> None:  # noqa: C901
    if prop in ("font-size", "color", "font-weight", "text-align"):
        _check_text_style(prop, node, value, report)
    elif prop == "flex":
        if value.strip() != "1":
            report.error(
                "L1-STYLE-FLEX",
                node,
                f'flex "{value}" is ignored',
                "only flex:1 is honoured",
            )
    elif prop == "display":
        if value.strip().lower() not in ("flex", "inline-flex", "grid"):
            report.error(
                "L1-STYLE-DISPLAY",
                node,
                f'display "{value}" is not mapped',
                "use flex, inline-flex, grid, or the row/col classes",
            )
    elif prop == "flex-direction":
        if value.strip().lower() != "column":
            report.error(
                "L1-STYLE-FLEX-DIRECTION",
                node,
                f'flex-direction "{value}" is not mapped',
                "horizontal is the default; column is the only explicit direction",
            )
    elif prop == "justify-content":
        if value.strip().lower() != "space-between":
            report.error(
                "L1-STYLE-JUSTIFY",
                node,
                f'justify-content "{value}" is not mapped',
                "only space-between is recognized",
            )
    elif prop == "align-items":
        if value.strip().lower() not in ("center", "flex-end"):
            report.error(
                "L1-STYLE-ALIGN-ITEMS",
                node,
                f'align-items "{value}" is not mapped',
                "use center, or flex-end for the compact bar-chart pattern",
            )
    elif prop == "gap":
        match = PX_RE.match(value)
        gap = int(match.group(1)) if match else None
        if gap not in ALLOWED_GAPS and not (
            value.strip() == "0" and is_relationship_connector(node)
        ):
            report.error(
                "L1-STYLE-GAP",
                node,
                f'gap "{value}" is outside the native rhythm',
                "use 4px, 8px, or 12px; gap:0 is reserved for a continuous "
                "connector containing two line segments and an SVG glyph",
            )
    elif prop == "grid-template-columns":
        normalized = re.sub(r"\s+", "", value.lower())
        if normalized not in ("1fr1fr", "repeat(2,1fr)", "repeat(3,1fr)"):
            report.error(
                "L1-STYLE-GRID",
                node,
                f'grid-template-columns "{value}" is not a supported compact grid',
                "use 1fr 1fr, repeat(2,1fr), or repeat(3,1fr)",
            )
    elif prop in ("width", "height"):
        if not (PX_RE.match(value) or PCT_RE.match(value)):
            report.error(
                "L1-STYLE-GEOMETRY",
                node,
                f'{prop} "{value}" is not mapped',
                "use a px or percentage value on a documented visual primitive",
            )
    elif prop == "background":
        lower = value.strip().lower().replace(" ", "")
        colors = re.findall(r"#[0-9a-f]{6,8}", lower)
        approved_rgba = lower in {
            "rgba(255,255,255,0.08)",
            "rgba(255,255,255,0.12)",
            "rgba(255,255,255,0.25)",
        }
        if colors:
            invalid = [c for c in colors if c not in ALLOWED_SURFACE_COLORS]
            if invalid:
                report.error(
                    "L1-STYLE-BACKGROUND",
                    node,
                    f"background uses unsupported colour(s): {', '.join(invalid)}",
                    "use the system accent/state palette or a documented white translucency",
                )
        elif not approved_rgba:
            report.error(
                "L1-STYLE-BACKGROUND",
                node,
                f'background "{value}" is not in the native surface palette',
                "use a documented solid/rgba colour or simple linear-gradient",
            )
    elif prop == "border-radius":
        match = PX_RE.match(value)
        radius = int(match.group(1)) if match else None
        if radius is None or not 0 <= radius <= 100:
            report.error(
                "L1-STYLE-RADIUS",
                node,
                f'border-radius "{value}" is not mapped safely',
                "use 0–100px",
            )
    elif prop == "padding":
        parts = value.strip().split()
        parsed = [PX_RE.match(part) for part in parts]
        nums = [int(match.group(1)) for match in parsed if match]
        if (
            len(parts) not in (1, 2)
            or len(nums) != len(parts)
            or any(n > 12 for n in nums)
        ):
            report.error(
                "L1-STYLE-PADDING",
                node,
                f'padding "{value}" is outside the compact group contract',
                "use one or two px values, each 0–12px",
            )
    elif prop in ("border-left", "border-top"):
        match = re.fullmatch(r"\s*(\d+)px\s+solid\s+(#[0-9a-fA-F]{6,8})\s*", value)
        if (
            match is None
            or int(match.group(1)) not in (2, 3, 4)
            or match.group(2).lower() not in ALLOWED_TEXT_COLORS
        ):
            report.error(
                "L1-STYLE-BORDER",
                node,
                f'{prop} "{value}" is not a supported semantic accent',
                "use a 2–4px solid border in the accent/state palette",
            )
    elif prop == "opacity":
        try:
            opacity = float(value)
        except ValueError:
            opacity = -1
        if not 0 <= opacity <= 1:
            report.error(
                "L1-STYLE-OPACITY",
                node,
                f'opacity "{value}" is invalid',
                "use a value from 0 to 1",
            )


def check_control_glyphs(root: Node, report: Report) -> None:
    """Nothing on an L1 card is tappable, so nothing may look tappable."""
    for node in root.walk():
        if node.elements:
            continue
        for char in node.all_text():
            if char in CONTROL_GLYPHS:
                report.error(
                    "L1-CONTROL-GLYPH",
                    node,
                    f"{char!r} reads as a control, and L1 has no controls",
                    CONTROL_GLYPHS[char]
                    + "; omit completed items instead of marking them",
                )
                break


def check_cache_safe_time(root: Node, report: Report) -> None:
    """Warn about text that changes while a fetched fragment sits in client cache."""
    for node in root.walk():
        if node.tag in ("svg", "text"):
            continue
        # Rows carry useful context across their cells (for example "Next" +
        # "7 min"). Other containers are skipped to avoid duplicate findings.
        if node.elements and "row" not in node.classes:
            continue
        value = node.all_text().strip()
        if value and any(pattern.search(value) for pattern in RELATIVE_TIME_PATTERNS):
            report.warn(
                "L1-TIME-RELATIVE",
                node,
                f"relative time {value!r} can become false while the card is cached",
                "render an absolute local event/start/end/update time derived on the server",
            )


def check_text_sizes(root: Node, report: Report) -> None:
    """Every piece of text needs a size on the scale, stated or via tp/tl.

    The renderer's default for an unstyled span is 16sp, a third under the 22sp the
    first-party rows use, so silence here is not neutral -- it is undersized.
    """
    for node in root.walk():
        if node.tag in OFF_SCALE_TAGS or node.tag in DROPPED_TAGS:
            continue  # already reported; a size would not save them
        if node.elements or not node.all_text().strip():
            continue  # containers and empty nodes carry no text of their own
        if in_exempt_pattern(node) or node.tag in ("svg", "text"):
            continue
        if node.classes & set(SIZED_CLASSES):
            continue
        if "font-size" in node.style:
            continue  # validity of the value is check_style_value's job
        report.error(
            "L1-TEXT-SIZE",
            node,
            f"<{node.tag}> has no size and will render at 16sp, undersized against "
            "the first-party cards",
            'add style="font-size:22px" for row text, or class="tp" / "tl"',
        )


def _numeric_attr(node: Node, name: str) -> float | None:
    try:
        return float(node.attrs.get(name, ""))
    except ValueError:
        return None


def is_sized_header_svg(node: Node) -> bool:
    return (
        node.tag == "svg"
        and _numeric_attr(node, "width") == HEADER_GLYPH_SIZE
        and _numeric_attr(node, "height") == HEADER_GLYPH_SIZE
    )


def is_wrapped_header_svg(node: Node) -> bool:
    parent = node.parent
    row = parent.parent if parent is not None else None
    return (
        is_sized_header_svg(node)
        and parent is not None
        and parent.tag == "div"
        and len(parent.elements) == 1
        and row is not None
        and row.tag == "div"
        and "row" in row.classes
    )


def check_media(root: Node, report: Report) -> None:
    for node in root.walk():
        if node.tag == "img":
            src = node.attrs.get("src", "")
            if not src.startswith("data:image"):
                report.error(
                    "L1-IMG-SRC",
                    node,
                    "img src must be a data:image URI",
                    "network images do not load in L1; use a glyph, or move the image to L2",
                )
            else:
                report.warn(
                    "L1-IMG-HEIGHT",
                    node,
                    "img is laid out at a fixed 180dp height, which will dominate the card",
                    "prefer a text glyph in L1",
                )
        elif node.tag == "svg":
            circles = [child for child in node.elements if child.tag == "circle"]
            if (
                "data-icon" not in node.attrs
                and len(circles) >= 6
                and any(child.tag == "text" for child in node.elements)
            ):
                report.warn(
                    "L1-SVG-DOTTED-RING",
                    node,
                    "radial progress is drawn as disconnected dots",
                    "use one stroked circle for the track and a server-generated "
                    "round-capped polyline for the continuous completed arc",
                )
            for child in node.elements:
                if child.tag not in ("line", "rect", "circle", "polyline", "text"):
                    report.error(
                        "L1-SVG-CHILD",
                        child,
                        f"<{child.tag}> inside svg is not drawn",
                        "only line, rect, circle, polyline and text are drawn; paths are not",
                    )
                if child.tag == "rect" and child.attrs.get("stroke") not in (
                    None,
                    "",
                    "none",
                ):
                    report.error(
                        "L1-SVG-RECT-STROKE",
                        child,
                        "rect stroke is ignored by the native SVG renderer",
                        "use four line elements for an outlined rectangle, or use a filled rect",
                    )
            if (
                node.attrs.get("data-icon")
                in {"circle_outline_24", "square_outline_24"}
                and len(node.elements) == 1
                and node.elements[0].tag in {"circle", "rect"}
            ):
                report.warn(
                    "L1-SVG-PLACEHOLDER",
                    node,
                    "header SVG is only a generic placeholder shape",
                    "draw a recognizable symbol from the tested recipes in references/widget/icons.md",
                )
            if node.parent is not None and "row" in node.parent.classes:
                report.error(
                    "L1-SVG-IN-ROW",
                    node,
                    "a direct SVG row child loses its dimensions and expands across the card",
                    "wrap the 24dp SVG in a plain div before the title",
                )


def check_header_icon(glyph_el: Node, report: Report) -> None:
    """The `data-icon` half: a real catalog name, or nothing at all.

    No shipped renderer reads it -- the text glyph is what draws. Checked anyway so
    the names are honest the day one does.
    """
    name = glyph_el.attrs.get("data-icon")
    if name is None:
        report.warn(
            "L1-ICON-MISSING",
            glyph_el,
            "header has a text glyph but no data-icon",
            'add data-icon="<name>" from references/widget/icons.md. Nothing reads it today -- the '
            "glyph is what renders -- but it is the name a future renderer would resolve",
        )
        return
    if not ICON_NAME_RE.match(name):
        report.error(
            "L1-ICON-NAME",
            glyph_el,
            f"data-icon {name!r} is not a valid icon name",
            "expected <concept>_<filled|outline>_<24|32>",
        )
        return
    catalog = known_icons()
    if catalog and name not in catalog:
        report.error(
            "L1-ICON-UNKNOWN",
            glyph_el,
            f"data-icon {name!r} is not in the catalog",
            "pick an icon name from the widget guide's icon recipes",
        )


# Codepoints at U+1F000 and above are the emoji planes: they render in colour on
# essentially every platform, which breaks a monochrome header even when the font
# has them. This is a rule about appearance, not about coverage.
EMOJI_FLOOR = 0x1F000


def check_header_glyph(glyph_el: Node, report: Report) -> None:
    check_header_icon(glyph_el, report)
    glyph = glyph_el.all_text().strip()
    if glyph_el.tag != "span":
        report.error("L1-HEADER-SHAPE", glyph_el, "header glyph must be a span")
    elif not glyph:
        report.error(
            "L1-HEADER-GLYPH",
            glyph_el,
            "header icon span is empty",
            "it needs a plain-text fallback character inside for builds without icon support",
        )
    elif len(glyph) > 1:
        report.error(
            "L1-HEADER-GLYPH",
            glyph_el,
            f'"{glyph}" is {len(glyph)} characters; the fallback is a single glyph',
        )
    elif ord(glyph) >= EMOJI_FLOOR:
        report.error(
            "L1-GLYPH-EMOJI",
            glyph_el,
            f'"{glyph}" is a colour emoji',
            "the header is monochrome — pick a plain symbol, or ● if nothing fits",
        )
    elif glyph not in CONFIRMED_GLYPHS:
        report.warn(
            "L1-GLYPH-UNCONFIRMED",
            glyph_el,
            f'"{glyph}" has not been confirmed to render in the device font',
            "keep it if it suits the icon, but look at the card on device — an absent "
            "character shows as an empty box. Fall back to ● if you cannot check.",
        )
    size = PX_RE.match(glyph_el.style.get("font-size", ""))
    if not size or int(size.group(1)) != HEADER_GLYPH_SIZE:
        report.error(
            "L1-HEADER-GLYPH-SIZE",
            glyph_el,
            f"header glyph must be {HEADER_GLYPH_SIZE}px",
            f'write style="font-size:{HEADER_GLYPH_SIZE}px"',
        )


def check_header_svg(svg_el: Node, report: Report) -> None:
    """Validate the explicitly-sized inline SVG used by the native header."""
    check_header_icon(svg_el, report)
    if not is_wrapped_header_svg(svg_el):
        report.error(
            "L1-HEADER-SVG-WRAPPER",
            svg_el,
            "header SVG must be the only child of a plain div wrapper",
            "the row mapper discards direct SVG dimensions; wrap it before the title",
        )
    if not is_sized_header_svg(svg_el):
        report.error(
            "L1-HEADER-SVG-SIZE",
            svg_el,
            "header SVG must be exactly 24dp square",
            'write width="24" height="24" viewBox="0 0 24 24"',
        )
    view_box = svg_el.attrs.get("viewbox", "").split()
    if view_box != ["0", "0", "24", "24"]:
        report.error(
            "L1-HEADER-SVG-VIEWBOX",
            svg_el,
            f"header SVG viewBox is {svg_el.attrs.get('viewbox', '')!r}",
            'use viewBox="0 0 24 24" so geometry scales predictably at 24dp',
        )
    if not svg_el.elements:
        report.error(
            "L1-HEADER-SVG-EMPTY",
            svg_el,
            "header SVG has no drawable primitives",
            "add line, rect, circle, polyline, or text children",
        )


def header_svg(icon_el: Node) -> Node | None:
    """Return the SVG from the one supported header wrapper shape."""
    if icon_el.tag != "div" or len(icon_el.elements) != 1:
        return None
    candidate = icon_el.elements[0]
    return candidate if candidate.tag == "svg" else None


def check_header_title(title_el: Node, report: Report) -> None:
    title = title_el.all_text().strip()
    if title_el.tag != "span" or HEADER_TITLE_CLASS not in title_el.classes:
        report.error(
            "L1-HEADER-SHAPE",
            title_el,
            f'header title must be <span class="{HEADER_TITLE_CLASS}">',
            "that is 24sp emphasized — the same size and weight as the first-party card header",
        )
    if not title:
        report.error("L1-HEADER-TITLE", title_el, "header title is empty")
    elif (
        len(title.split()) > HEADER_TITLE_MAX_WORDS
        or len(title) > HEADER_TITLE_MAX_CHARS
    ):
        report.error(
            "L1-HEADER-TITLE",
            title_el,
            f'title "{title}" is too long for one line beside the glyph',
            f"at most {HEADER_TITLE_MAX_WORDS} words and {HEADER_TITLE_MAX_CHARS} characters; "
            "put the changing detail in the body",
        )


def check_header(root: Node, report: Report) -> Node | None:
    """Every card opens the same way. Returns the header node, or None."""
    top = root.elements
    if not top:
        report.error("L1-EMPTY", root, "fragment is empty", "never emit a blank card")
        return None

    header = top[0]
    if header.tag != "div" or "row" not in header.classes:
        report.error(
            "L1-HEADER-MISSING",
            header,
            "first element must be the header row",
            'expected <div class="row"><svg width="24" height="24" '
            'viewBox="0 0 24 24">...</svg><span class="tp">Title</span></div>',
        )
        return None

    kids = header.elements
    if len(kids) != 2:
        report.error(
            "L1-HEADER-SHAPE",
            header,
            f"header row must hold exactly an icon and a title, found {len(kids)} elements",
            'one 24dp SVG (or glyph fallback), one <span class="tp"> title, nothing else',
        )
        return header

    svg = kids[0] if kids[0].tag == "svg" else header_svg(kids[0])
    if svg is not None:
        check_header_svg(svg, report)
    else:
        check_header_glyph(kids[0], report)
    check_header_title(kids[1], report)
    return header


def check_composition_shell(root: Node, header: Node, report: Report) -> None:
    """Flag valid-but-flat markup that loses the shared first-party rhythm."""
    if not header.elements or header_svg(header.elements[0]) is None:
        return  # Legacy glyph cards remain valid; new SVG cards use the improved shell.
    if header.style.get("margin-bottom") != HEADER_GAP:
        report.warn(
            "L1-RHYTHM-HEADER",
            header,
            "header has no standard separation from the answer",
            'add style="margin-bottom:8px" to the header row',
        )
    body = [node for node in root.elements if node is not header]
    if not (len(body) == 1 and body[0].tag == "div" and "col" in body[0].classes):
        report.warn(
            "L1-RHYTHM-BODY",
            body[0] if body else header,
            "body is not grouped into one native rhythm column",
            'wrap everything after the header in one <div class="col">',
        )


def content_units(node: Node) -> int:
    """How many visual lines a top-level element costs."""
    if is_progress_bar(node) or is_trend_chart(node):
        return 1
    if "col" in node.classes:
        return max(1, len(node.elements))
    return 1


def rendered_lines(node: Node) -> int:
    """Lines this element costs once the renderer has wrapped it.

    Approximate by design -- the true width depends on font metrics -- so it
    drives a warning, never an error. A row's cells sit side by side, so its
    text shares one line's worth of budget; a col stacks its children.
    """
    if is_progress_bar(node) or is_trend_chart(node):
        return 1
    if "col" in node.classes:
        return sum(rendered_lines(c) for c in node.elements) or 1
    text = node.all_text().strip()
    if not text:
        return 1
    return max(1, -(-len(text) // ROW_CHAR_BUDGET))


def check_rendered_lines(body: list[Node], report: Report) -> None:
    """Warn when estimated rendered height exceeds the card line budget."""
    if not body:
        return
    total = sum(rendered_lines(n) for n in body)
    if body and total > MAX_RENDERED_LINES:
        report.warn(
            "L1-DENSITY-LINES",
            body[-1],
            f"about {total} rendered lines below the header, over the "
            f"{MAX_RENDERED_LINES}-line ceiling",
            "units and rendered lines are not the same -- a wrapped question is "
            "one unit and two lines. Drop an entry or shorten the text",
        )


def check_repeated_trailing(body: list[Node], report: Report) -> None:
    """A trailing value identical on every row is a heading, not metadata.

    Three rows all reading "17 Aug" spend a third of the card's width saying one
    thing once. Either lift it into a context line, or show something that tells
    the rows apart.
    """
    trailing = []
    for node in body:
        if node.tag != "div" or "row" not in node.classes:
            continue
        cells = node.elements
        if len(cells) < 2:
            continue
        if cells[-1].style.get("text-align") != "right":
            continue
        trailing.append((node, cells[-1].all_text().strip()))

    if len(trailing) < 2:
        return
    values = {text for _, text in trailing if text}
    if len(values) == 1:
        report.warn(
            "L1-ROW-SAMEVALUE",
            trailing[0][0],
            f"every row has the same trailing value: {values.pop()!r}",
            "identical on every row means it is a heading — move it to one context line, "
            "or show something that differentiates the rows",
        )


def check_repeated_leading(body: list[Node], report: Report) -> None:
    """Repeated scaffolding such as Next / Then / Then hides item identity."""
    leading = []
    for node in body:
        if node.tag != "div" or "row" not in node.classes:
            continue
        cells = node.elements
        if len(cells) < 2:
            continue
        value = cells[0].all_text().strip().lower()
        if value:
            leading.append((node, value))

    counts: dict[str, int] = {}
    for _, value in leading:
        counts[value] = counts.get(value, 0) + 1
    repeated = {value for value, count in counts.items() if count > 1}
    if repeated:
        node = next(node for node, value in leading if value in repeated)
        report.warn(
            "L1-ROW-REPEATED-LABEL",
            node,
            "repeated leading labels hide what distinguishes the rows: "
            + ", ".join(sorted(repeated)),
            "lead with the item identity or absolute time; avoid Next / Then / Then scaffolding",
        )


def composition_nodes(body: list[Node]) -> list[Node]:
    """Unwrap the canonical body col so shape checks see its visual children."""
    if len(body) == 1 and body[0].tag == "div" and "col" in body[0].classes:
        return body[0].elements
    return body


def check_trend_charts(root: Node, archetype: str, report: Report) -> None:
    """Keep the native CSS bar primitive compact, single-series, and subordinate."""
    for node in root.walk():
        if not is_trend_chart(node):
            continue
        if archetype not in ("trend", "custom"):
            report.error(
                "L1-CHART-ARCHETYPE",
                node,
                f"a compact trend chart does not belong in the {archetype} layout",
                "use it only when ordered shape is part of a Trend answer",
            )
        height = PX_RE.match(node.style.get("height", ""))
        height_px = int(height.group(1)) if height else 0
        if not 32 <= height_px <= 48:
            report.error(
                "L1-CHART-HEIGHT",
                node,
                f"bar chart height is {height_px}px",
                "use 32–48px; the chart is subordinate to the value",
            )
        gap = PX_RE.match(node.style.get("gap", ""))
        gap_px = int(gap.group(1)) if gap else 3
        if gap_px not in (3, 4):
            report.error(
                "L1-CHART-GAP",
                node,
                f"bar chart gap is {gap_px}px",
                "use gap:3px or gap:4px",
            )
        bars = node.elements
        if not 5 <= len(bars) <= 12:
            report.error(
                "L1-CHART-BARS",
                node,
                f"bar chart has {len(bars)} bars",
                "use 5–12 bars for a compact ordered window",
            )
        fills = {bar.style.get("background", "").lower() for bar in bars}
        if len(fills) != 1:
            report.error(
                "L1-CHART-SERIES",
                node,
                "bar chart uses multiple fill colours",
                "use one series and one semantic fill colour",
            )


def check_archetype_shape(body: list[Node], archetype: str, report: Report) -> None:
    """Per-layout structural rules that density alone does not catch."""
    if archetype != "fact-rows":
        return
    for node in composition_nodes(body):
        if node.tag == "div" and "row" in node.classes:
            continue
        report.error(
            "L1-FACTROWS-SHAPE",
            node,
            f"fact-rows allows label/value rows only, found a bare <{node.tag}>",
            "a stray line under the rows reads as an overflow fragment — fold it into "
            "the row it belongs to, or drop it",
        )


def short_list_max(body: list[Node]) -> int:
    """Six units for two-line entries, four for a plain list of rows.

    Six rows is a wall of text; three entries of two lines is still three things
    to read. An entry is counted by its *content* line -- a bare span with no
    trailing-line class, or a whole col. Two is the minimum that can be an
    entry-shaped card, so one stray span among rows cannot unlock the larger
    budget. The last element is skipped so a `+N more` footer does not read as
    an entry.
    """
    body = composition_nodes(body)
    entries = sum(
        1
        for n in body[:-1]
        if (n.tag == "span" and not (n.classes & ENTRY_TRAILING_CLASSES))
        or (n.tag == "div" and "col" in n.classes)
    )
    return 6 if entries >= 2 else 4


def is_content_span(node: Node) -> bool:
    """A bare span carrying an entry's identifying text, not its metric."""
    return (
        node.tag == "span"
        and not (node.classes & ENTRY_TRAILING_CLASSES)
        and "tl" not in node.classes
    )


def is_trailing_line(node: Node) -> bool:
    """An entry's second line: a dim/coloured span, or the row one sits in."""
    if node.tag == "span":
        return bool(node.classes & ENTRY_TRAILING_CLASSES)
    return (
        node.tag == "div"
        and "row" in node.classes
        and any(c.classes & ENTRY_TRAILING_CLASSES for c in node.elements)
    )


def check_entry_order(body: list[Node], archetype: str, report: Report) -> None:
    """The identifying line comes first, its metric beneath.

    Reversed, a card passes every other rule and still reads backwards.

    Gated on the card being entry-shaped -- at least one bare content span at the
    top level. Without that gate a shopping list (rows carrying a `ts` quantity),
    a status roster (rows carrying a coloured dot) and the empty state (a lone
    dim line) all look like misplaced metrics. Order inside a row is still not
    inferable; see render-contract.md.
    """
    body = composition_nodes(body)
    if archetype == "short-list":
        if not any(is_content_span(n) for n in body):
            return
        for i, node in enumerate(body[:-1]):
            if not is_trailing_line(node):
                continue
            if i and is_content_span(body[i - 1]):
                continue
            report.warn(
                "L1-ORDER-ENTRY",
                node,
                "this entry's metric line comes before its content line",
                "put the headline or question first and its source or metric beneath",
            )
    elif archetype == "trend":
        subject = next((i for i, n in enumerate(body) if is_content_span(n)), None)
        hero = next(
            (
                i
                for i, n in enumerate(body)
                if "tl" in n.classes or any("tl" in c.classes for c in n.walk())
            ),
            None,
        )
        if subject is not None and hero is not None and hero < subject:
            report.warn(
                "L1-ORDER-ENTRY",
                body[hero],
                "the value comes before the subject it describes",
                "when the subject is in the body it goes above the value, not below",
            )


def check_density(
    root: Node, header: Node, archetype: str, state: str, report: Report
) -> None:
    body = [n for n in root.elements if n is not header]
    if state in ("empty", "error"):
        check_rendered_lines(body, report)
        total = sum(content_units(n) for n in body)
        if not 1 <= total <= 2:
            report.error(
                "L1-FALLBACK-DENSITY",
                body[-1] if body else root,
                f"{state} state needs one or two body lines, found {total}",
                "keep the stable header and one concise status line; add an update time only "
                "when it changes interpretation",
            )
        return
    check_archetype_shape(body, archetype, report)
    check_entry_order(body, archetype, report)
    check_rendered_lines(body, report)
    check_repeated_trailing(composition_nodes(body), report)
    check_repeated_leading(composition_nodes(body), report)
    check_trend_charts(root, archetype, report)
    total = sum(content_units(n) for n in body)
    limits = dict(ARCHETYPE_LIMITS[archetype])
    if archetype == "short-list":
        limits["max"] = short_list_max(body)
    if state == "stale":
        limits["max"] += 1  # freshness may cost one extra line beyond the normal shape

    if total > limits["max"]:
        report.error(
            "L1-DENSITY-MAX",
            body[-1] if body else root,
            f"{archetype} allows at most {limits['max']} lines below the header, found {total}",
            "L1 answers one question; move the rest to L2",
        )
    if total < limits["min"]:
        report.error(
            "L1-DENSITY-MIN",
            root,
            f"{archetype} needs at least {limits['min']} line(s) below the header, found {total}",
            "a header on its own is not a complete Widget card",
        )

    for node in composition_nodes(body):
        if node.tag == "div" and "row" in node.classes:
            text = node.all_text()
            if len(text) > ROW_CHAR_BUDGET:
                report.warn(
                    "L1-DENSITY-ROWCHARS",
                    node,
                    f"row is {len(text)} characters and is likely to wrap "
                    f"(budget {ROW_CHAR_BUDGET})",
                    "shorten the label, or drop the row",
                )


def check_rows(root: Node, report: Report) -> None:
    """A label/value row needs both cells weighted, value aligned to the end."""
    for node in root.walk():
        if node.tag != "div":
            continue

        is_row = "row" in node.classes
        is_grid = (
            node.style.get("display", "").strip().lower() == "grid"
            and "grid-template-columns" in node.style
        )
        if not is_row and not is_grid:
            continue

        kids = node.elements
        is_header = (
            is_row
            and node.parent is not None
            and node.parent.tag == "#root"
            and bool(node.parent.elements)
            and node.parent.elements[0] is node
        )
        weighted = [kid for kid in kids if kid.style.get("flex") == "1"]
        distributed = (
            bool(weighted)
            or is_grid
            or (
                node.style.get("justify-content", "").strip().lower() == "space-between"
            )
        )
        if distributed and not is_header and node.style.get("width") != "100%":
            report.error(
                "L1-LAYOUT-SHRINKWRAP",
                node,
                "distributed layout has no full-width parent and may shrink-wrap on the native renderer",
                "add width:100% to this row or grid; child flex only divides width the parent already owns",
            )

        if len(kids) != 2:
            continue
        label, value = kids
        if label is not None and value is not None:
            if is_row and len(weighted) == 1:
                report.error(
                    "L1-LAYOUT-UNBALANCED",
                    node,
                    "two-zone row weights only one direct child and can cluster both zones against one edge",
                    "put flex:1 on both direct children so the native row allocates two balanced regions",
                )
            aligned = value.style.get("text-align") == "right"
            if aligned and len(weighted) != 2:
                report.warn(
                    "L1-ROW-ALIGN",
                    node,
                    "right-aligned value without flex:1 on both cells will not reach the edge",
                    'put style="flex:1" on the label and style="flex:1;text-align:right" on the value',
                )


def check_fragment(
    html: str,
    archetype: str,
    source: str = "<stdin>",
    state: str = "normal",
) -> Report:
    parser = FragmentParser()
    parser.feed(html)
    parser.close()
    root = parser.root

    # These passes are independent of each other and of their order: where one
    # rule defers to another (check_text_sizes skipping OFF_SCALE_TAGS and
    # DROPPED_TAGS) it consults the shared constant, not whether a finding was
    # already emitted. Reordering changes only the order findings are printed.
    # The single real dependency is explicit below: check_density needs the node
    # check_header identified, so it is passed as an argument rather than implied.
    report = Report(source)
    check_tags(root, report)
    check_classes(root, report)
    check_styles(root, report)
    check_text_sizes(root, report)
    check_control_glyphs(root, report)
    check_cache_safe_time(root, report)
    check_media(root, report)
    header = check_header(root, report)
    check_rows(root, report)
    if header is not None:
        check_composition_shell(root, header, report)
        check_density(root, header, archetype, state, report)
    return report


# --------------------------------------------------------------------------
# Output
# --------------------------------------------------------------------------


def collect_reports(paths: list[str], archetype: str, state: str) -> list[Report]:
    if not paths:
        return [check_fragment(sys.stdin.read(), archetype, "<stdin>", state)]
    reports = []
    for path in paths:
        with open(path, encoding="utf-8") as handle:
            reports.append(check_fragment(handle.read(), archetype, path, state))
    return reports


def emit_json(reports: list[Report], archetype: str, state: str, strict: bool) -> int:
    payload = [
        {
            "source": report.source,
            "archetype": archetype,
            "state": state,
            "findings": report.findings,
            "ok": not report.errors and not (strict and report.warnings),
        }
        for report in reports
    ]
    print(json.dumps(payload, indent=2))
    return 0 if all(item["ok"] for item in payload) else 1


def print_report(report: Report, archetype: str, state: str, strict: bool) -> int:
    icon = {"error": "ERROR  ", "warning": "warning"}
    for finding in report.findings:
        line = f"{report.source}:{finding['line']}"
        print(
            f"{icon[finding['level']]} {line}  [{finding['rule']}] {finding['message']}"
        )
        if finding["hint"]:
            print(f"                 -> {finding['hint']}")

    errors, warnings = len(report.errors), len(report.warnings)
    if not report.findings:
        print(f"OK  {report.source} is a valid {archetype} card [{state}]")
    else:
        print(
            f"\n{report.source}: {errors} error(s), {warnings} warning(s) "
            f"[{archetype}, {state}]"
        )
    return 1 if errors or (strict and warnings) else 0


def selftest() -> int:
    here = os.path.dirname(os.path.abspath(__file__))
    fixtures = os.path.join(here, "fixtures")
    expected_path = os.path.join(fixtures, "expected.json")
    if not os.path.isfile(expected_path):
        print(f"no fixtures at {expected_path}", file=sys.stderr)
        return 1

    with open(expected_path, encoding="utf-8") as handle:
        expected = json.load(handle)

    failures = 0
    for name in sorted(expected):
        spec = expected[name]
        path = os.path.join(fixtures, name)
        with open(path, encoding="utf-8") as handle:
            report = check_fragment(
                handle.read(),
                spec["archetype"],
                name,
                spec.get("state", "normal"),
            )
        got = report.rules_hit()
        want = sorted(spec["errors"])
        # "warnings" is optional: declared only by fixtures that exist to pin a
        # warning, so every other fixture stays indifferent to advisory rules.
        got_warn = report.warnings_hit() if "warnings" in spec else None
        want_warn = sorted(spec["warnings"]) if "warnings" in spec else None
        if got == want and got_warn == want_warn:
            suffix = f" warn={want_warn}" if want_warn else ""
            print(f"pass  {name}  {want or '(clean)'}{suffix}")
        else:
            failures += 1
            print(
                f"FAIL  {name}"
                f"\n        expected {want} warn={want_warn}"
                f"\n        got      {got} warn={got_warn}"
            )

    print(f"\n{len(expected) - failures}/{len(expected)} fixtures behaved as expected")
    return 1 if failures else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate an L1 Widget card fragment against the render contract."
    )
    parser.add_argument(
        "paths", nargs="*", help="fragment files; reads stdin when omitted"
    )
    parser.add_argument(
        "--archetype",
        default="custom",
        choices=ARCHETYPES,
        help="layout the card is meant to be; sets the density limits (default: custom)",
    )
    parser.add_argument(
        "--state",
        default="normal",
        choices=("normal", "empty", "stale", "error"),
        help="rendering state; fallback states use their compact one-to-two-line contract",
    )
    parser.add_argument("--json", action="store_true", help="machine-readable output")
    parser.add_argument(
        "--strict", action="store_true", help="treat warnings as failures"
    )
    parser.add_argument(
        "--selftest", action="store_true", help="run against the bundled fixtures"
    )
    parser.add_argument(
        "--list-glyphs", action="store_true", help="print the confirmed-glyph set"
    )
    args = parser.parse_args(argv)

    if args.list_glyphs:
        for char, entity in CONFIRMED_GLYPHS.items():
            print(f"{char}  {entity}")
        return 0

    if args.selftest:
        return selftest()

    reports = collect_reports(args.paths, args.archetype, args.state)

    if args.json:
        return emit_json(reports, args.archetype, args.state, args.strict)

    status = 0
    for report in reports:
        status |= print_report(report, args.archetype, args.state, args.strict)
    return status


if __name__ == "__main__":
    sys.exit(main())
