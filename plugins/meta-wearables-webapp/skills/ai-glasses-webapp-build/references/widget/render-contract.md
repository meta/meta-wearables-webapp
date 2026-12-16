# The L1 render contract

The L1 widget is rendered as native components, not as a browser page. Return an HTMLLite
fragment containing the final values. L1 does not execute scripts or apply stylesheets.

Two consequences drive every rule below:

1. **Anything the translator does not recognise is dropped silently.** No error, no console
   warning, no fallback. A table becomes nothing. A bulleted list becomes nothing. The card just
   renders half-empty and looks broken.
2. **The system owns the card frame.** Background, corner radius, border, focus glow and the outer
   inset are drawn around your fragment. Your job is the contents, and only the contents.

Run the [fragment checker](authoring.md#record-and-validate-the-decision) on your output.

It checks vocabulary, density and — where the shape makes order knowable — that an entry's
identifying line precedes its metric. It does **not** check order inside a row, or between rows:
a card with its columns or rows in the wrong sequence can pass clean. Assert that in the app's own
tests.

---

## What you emit

A bare HTML fragment. No `<html>`, no `<head>`, no `<body>`, no document wrapper.

```html
<div class="row" style="margin-bottom:8px"><div><svg class="icon" data-icon="airplane_outline_24" width="24" height="24" viewBox="0 0 24 24"><polyline points="3,13 21,8 14,15 14,20 11,17 8,19 9,15 3,13" fill="none" stroke="#FFFFFF" stroke-width="2" /></svg></div><span class="tp">Flight</span></div>
<div class="col"><div class="row" style="width:100%"><span class="ts" style="font-size:22px;flex:1">Gate</span><span style="font-size:22px;flex:1;text-align:right">F12</span></div></div>
```

The values must already be in the HTML when it is fetched. Nothing runs on the glasses, so a
number that arrives via `fetch()` in the browser will never arrive here — bake it in when the app
is built and deployed, or render it with a server function.

The client may cache that fetched fragment. Do not bake in a countdown or relative age such as
`in 56m`, `12m ago`, `6m left`, or a rolling wait estimate. It continues changing after fetch and
quietly becomes false. Convert source timestamps to an absolute local event time (`Leave 2:34 PM`,
`Ends 6:42 PM`, `Since 3:08 PM`) before emitting the fragment. If the source does not provide
enough information to derive one, omit the moving value rather than inventing it. Completed
durations such as `Slept 7h 18m` are safe.

Relative calendar words also decay in cache: `today`, `tonight`, `tomorrow`, `yesterday`, and
`this morning` must become an absolute date or observation time when one is available.

Do not invent an `Updated` time for a stale state either. If the source does not expose the fetch
or observation timestamp, use stable wording such as `Data may be stale`.

## Tags

**Use these:** `div`, `span`, `p`, `br`, `hr`, and inline `svg` composed from `line`, `rect`,
`circle`, `polyline`, and `text`. Heading and emphasis tags technically map, but their fixed sizes
are off the design scale; use the type classes instead.

**These are dropped:**

| Tag | Why, and what to do instead |
|---|---|
| `table`, `tr`, `td` | Dropped. Use one `div.row` per line. |
| `ul`, `ol`, `li` | Dropped. Use one `div.row` per item. |
| `script` | No JavaScript runs. Render the values server-side. |
| `style`, `link` | Stylesheets are stripped. Use the class vocabulary below. |
| `form`, `input`, `select`, `textarea`, `button` | L1 is not interactive. Interaction belongs in L2. |
| `a` | Not a link. The **whole card** taps through to L2. |
| `iframe`, `canvas`, `video`, `audio` | Not rendered. |

## Text sizes

**The renderer's defaults are too small — always state the size.** Left alone it renders a plain
span at 16sp, where the first-party cards use 22sp. It gets there by loading the 32sp house text
appearance and then shrinking it. Silence is not neutral: an unstyled card comes out roughly a
third undersized and reads as foreign the moment it sits beside a built-in card.

Two classes land on a correct size by themselves. Everything else needs an explicit size.

| Write | Renders | Use for |
|---|---|---|
| `class="tp"` | 24, emphasized | The header title — same size and weight as the first-party header |
| `class="tl"` | 32, emphasized | The one hero value on the card |
| `style="font-size:22px"` | 22 | Row text and context lines — the standard body size |
| `class="ts" style="font-size:22px"` | 22, dimmed | Labels, context, "+3 more" |
| `class="ta" style="font-size:22px"` | 22, accent | One accented value. Rare. |

The scale is **22 / 24 / 32 / 36 / 40**. Nothing else exists — `18px` is not a smaller option, it is
off the scale.

**Never use `<b>`, `<strong>`, `<i>`, `<em>` or `<h3>`–`<h6>`.** They render at a hard-coded 16 or
18sp, and the renderer does not apply inline styles to them, so there is no way to pull them back
onto the scale. For emphasis at header size use `class="tp"`; for bold body text use
`font-size:22px;font-weight:700`.

## Colour

Use the classes. Never pick a hex.

| Class | Meaning |
|---|---|
| *(none)* | Primary text |
| `ts` | Secondary / dimmed |
| `ta` | Accent |
| `pos` | Good, healthy, on track |
| `neg` | Bad, failed, unsafe |
| `warn` | Needs attention |

Colour is a signal, not decoration. If every row is coloured, none of them mean anything. Use a
state class only when the state changes what the wearer should do.

**The normal state is not coloured.** `Good`, `On time`, `All clear`, `Locked` — these stay white.
Green on "everything is fine" is the same mistake as red on everything: it spends the wearer's
attention on a card that needed none.

When a value has named bands, **map every band explicitly** — no band left unassigned, no default
fallthrough — and put the first colour on **the first band where the wearer would do something
differently**, not further up where it feels safer.

```js
// air quality — the first band a sensitive person acts on is Moderate, so that is
// where colour starts. "Good" is the normal state and stays plain.
{ max:  50, label: 'Good',             cls: null   },
{ max: 100, label: 'Moderate',         cls: 'warn' },
{ max: 150, label: 'Sensitive groups', cls: 'warn' },
{ max: Infinity, label: 'Unhealthy',   cls: 'neg'  },
```

An unassigned band is the bug to watch for: it renders plain, so a card silently looks calm at a
value that should have raised an eyebrow. A magnitude card that colours from M5 stays plain on most
days — that is the point, and it is why the colour lands when it finally appears.

**If a server function holds the state, make sure the state is real.** A card whose data comes
from a function the app also writes to needs that state in a durable store — a database or KV.
Serverless instances are not shared: a write lands on one instance and the card's read lands on
another, so an in-memory fallback returns defaults every time. The card does not error, it just
serves the default state forever, which looks exactly like a card that is stuck. If a store is not
configured, say so on the card rather than presenting the defaults as fact.

**Never present an unknown state as a known one.** `All secure` is a claim. If the read fell back
to defaults, or the store was unreachable, or the data is older than it should be, the card must
say that — `Not synced`, `Status unknown`, `Updated 9:41`. A confident card built on a failed read
is the worst outcome here, because nothing looks wrong.

**Never imply state you cannot see.** If the card is built from a baked schedule and the ticks
live on the device, then `Car seat · due Tue` is true and `3 still to do` is a lie — one describes
the schedule, the other claims knowledge of what has been done. This is the most plausible-looking
way a card goes wrong: the wording is confident, the layout is legal, the checker passes, and the
statement is false. Say what you know, in the tense you know it.

## Spacing and grouping

This is the single biggest thing that makes a card look native or foreign.

- Stacked elements are spaced **automatically**.
- Elements inside a `.row` are spaced **automatically**.

That shared rhythm is the default that makes cards from different apps line up. Do not add root
padding: the system already insets the card. Use the supported spacing API only inside a documented
component—4/8/12px gaps, up to 12px padding on a small nested group, and the two authored margins
below. See `css-model.md` for the mental model and exact patterns.

**The automatic gap is not uniform.** Top-level elements get **no** gap at all — the fragment's
children are assembled with plain `addView` and no margins. A `col`'s children get a hardcoded
**8dp**, and a `.row`'s get 12dp horizontally. That asymmetry decides how you group things.

**Two deliberate spacing rules:** put `margin-bottom:8px` on the header row, and put the entire
body in one `div.col` so its children receive the native 8dp rhythm. Do not flatten body lines into
unspaced top-level siblings.

For a tighter two-line pair that belongs together, nest both lines in one generic `div` inside the
body column. A semantic rail or a small nested surface may distinguish the group when it carries
meaning. Prefer structure over arbitrary margins.

```html
<div class="col">
  <div><span style="font-size:22px">Primary item</span><span class="ts" style="font-size:22px">Source · 1h</span></div>
  <div><span style="font-size:22px">Next item</span><span class="ts" style="font-size:22px">Other source · 3h</span></div>
</div>
```

`margin-top` is unreliable in a container that spaces its children because the renderer applies
its own top margin afterward. Prefer `col`, `gap`, padding inside a nested group, or the standard
8px header separation.

## Layout

**Stack** — the default. Top-level elements stack vertically.

**Row** — `class="row"`. Children sit side by side, vertically centred.

**Label and value** — the first-party pattern: label flush left, value flush right.

```html
<div class="row" style="width:100%">
  <span class="ts" style="font-size:22px;flex:1">Battery</span>
  <span style="font-size:22px;flex:1;text-align:right">78%</span>
</div>
```

The row needs `width:100%` and both cells need `flex:1`. Child flex divides width the parent already
owns; it does not expand a shrink-wrapped native row. Without both parts the value can sit near the
label while a large band of the card remains unused.

**Group** — `class="col"` when lines belong together as one unit.

The mapper also supports a bounded inline layout/surface API: flex, two- or three-column grids,
4/8/12px gaps, small nested padding/background groups, semantic borders, fixed geometry, and
opacity. These map to native views rather than browser CSS. Read `css-model.md` before using them;
unsupported properties are still ignored, and a second root card surface is forbidden.

## The header

Every card opens with the same row, matching the first-party card header:

```html
<div class="row" style="margin-bottom:8px"><div><svg class="icon" data-icon="airplane_outline_24" width="24" height="24" viewBox="0 0 24 24"><polyline points="3,13 21,8 14,15 14,20 11,17 8,19 9,15 3,13" fill="none" stroke="#FFFFFF" stroke-width="2" /></svg></div><span class="tp">Flight</span></div>
```

- A plain `div` containing one inline SVG at **24×24dp**, carrying a semantic `data-icon` name
  from `references/icons.md`. Use `viewBox="0 0 24 24"` and simple supported primitives.
- A `<span class="tp">` title of at most 3 words and 22 characters.
- Nothing else in the row.

The SVG is what shows: no shipped renderer resolves `data-icon`, but keeping the catalog name
records semantic intent for future native resolution. A single 24px monochrome glyph remains an
allowed fallback when the icon cannot be expressed with supported SVG primitives.

The title names the thing, not the app's plumbing: `Flight`, `Habits`, `Front door`, `Departures`.
Never `External widget`, a route name, or a bare domain. Anything that changes — the current flight
number, the score, the count — belongs in the body, not the title. The app's own name is allowed
and is often the best choice: `Substack` beats `Newsletters` when that is what the wearer calls it.

## Icons: use a small inline SVG

Inline SVG is the preferred header icon. The translator draws `line`, `rect`, `circle`,
`polyline`, and `text` directly to a native canvas. It does not draw `path`, `g`, gradients, masks,
or external SVG files.

- Wrap the SVG in one plain `div`, then set `width="24"`, `height="24"`, and
  `viewBox="0 0 24 24"`. The wrapper is required because the row mapper replaces a direct SVG
  child's dimensions; without it the icon expands across the card and squeezes the title away.
- Use few strokes, normally white at 2px, and large negative spaces. Test at actual 24dp.
- `rect` currently supports fill but not stroke; use four `line` elements for an outlined box.
- Network images do not load. `data:` bitmap images render at a fixed 180dp height and are not
  suitable for a header icon.
- Use a single monochrome text glyph only as a compatibility fallback. Never use colour emoji.

## Visual primitives

These primitives and the relationship connector documented in `css-model.md` are the supported
places for inline geometry. The renderer detects their bounded shapes and rebuilds them natively.
Copy the primitives verbatim and change only the documented values; connectors may vary their
simple semantic glyph and endpoints while staying within the supported SVG and fixed-geometry API.
A connector may contain one small wrapped SVG composed of `line`, `rect`, `circle`, `polyline`,
and `text`, plus a thin fixed-size `div` line. It must not use `path`, `g`, masks, gradients, or
invented topology. Keep the exact endpoint labels in ordinary text so geometry never carries the
only copy of a fact.

**Progress bar** — a track with one fill. Keep the track 20px or shorter.

```html
<div style="height:8px;background:rgba(255,255,255,0.25);border-radius:4px">
  <div style="width:20%;background:#78BEFF;border-radius:4px"></div>
</div>
```

`rgba(255,255,255,0.25)` is the system track colour. Fill with the accent `#78BEFF`, or with
`#1EA920` / `#FF5668` / `#F88617` when the value carries a good / bad / attention meaning.

For a small whole-number capacity, a **segmented availability strip** can communicate individual
units more honestly than a continuous percentage. Use one fixed segment per real unit, at most 12,
with available/complete units in accent and the rest in the translucent track colour:

```html
<div style="display:flex;gap:4px;height:8px"><div style="flex:1;height:8px;background:#78BEFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#78BEFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#78BEFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#33FFFFFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#33FFFFFF;border-radius:4px"></div></div>
```

The text above still states the exact count. Do not use segments for large totals or invent units.

**Compact bar graph** — an optional subordinate view of shape over a short ordered window. Use it
only when rises, falls, spikes, or consistency are part of the quick-read answer. State the current
value and the window in text; the graph does not carry axes, exact values, or multiple series.

```html
<div style="display:flex;align-items:flex-end;height:40px;gap:4px">
  <div style="height:35%;background:#78BEFF;border-radius:2px"></div>
  <div style="height:48%;background:#78BEFF;border-radius:2px"></div>
  <div style="height:42%;background:#78BEFF;border-radius:2px"></div>
  <div style="height:61%;background:#78BEFF;border-radius:2px"></div>
  <div style="height:72%;background:#78BEFF;border-radius:2px"></div>
  <div style="height:68%;background:#78BEFF;border-radius:2px"></div>
  <div style="height:90%;background:#78BEFF;border-radius:2px"></div>
</div>
```

Use 5–12 bars, a 32–48px container, one fill colour, and `gap:3px` or `gap:4px`. The renderer
recognises this exact bottom-aligned flex shape and rebuilds it natively. Do not use it for an
unordered set or merely because numeric history exists.

When exact timing matters, use the one context slot below the graph as an aligned first/last or
current/peak time row. Do not label every bar.

**Continuous radial progress** — an optional compact treatment for a bounded score when a ring plus
a side-by-side interpretation uses the card better than a full-width bar. The renderer does not
support SVG dash arrays or paths. Use a stroked circle for the complete track and generate a
round-capped polyline along the completed arc on the server. Print the exact value in the centre;
the arc communicates extent while the text carries precision.

```html
<div class="row" style="width:100%">
  <div style="flex:1"><svg width="88" height="88" viewBox="0 0 88 88"><circle cx="44" cy="44" r="32" fill="none" stroke="#33FFFFFF" stroke-width="8" /><polyline points="44.0,12.0 47.2,12.2 50.5,12.7 53.6,13.5 56.6,14.6 59.6,16.0 62.3,17.8 64.9,19.8 67.2,22.0 69.4,24.5 71.2,27.1 72.8,30.0 74.0,33.0 75.0,36.1 75.6,39.3 76.0,42.5 76.0,45.8 75.6,49.0 74.9,52.2 74.0,55.3 72.7,58.2 71.1,61.1 69.2,63.7 67.1,66.2 64.7,68.4 62.1,70.4 59.3,72.1 56.4,73.5 53.4,74.6 50.2,75.4 47.0,75.9 43.7,76.0 40.5,75.8 37.3,75.3 34.2,74.4 31.1,73.3 28.2,71.8 25.5,70.1 22.9,68.1 20.6,65.8 18.5,63.3 16.7,60.6 15.1,57.8 13.9,54.8 12.9,51.7 12.3,48.5 12.0,45.2 12.1,42.0" fill="none" stroke="#78BEFF" stroke-width="8" /><text x="44" y="51" font-size="22" text-anchor="middle" fill="#FFFFFF">76</text></svg></div>
  <div class="col" style="flex:1"><span class="pos" style="font-size:22px">▲ 9 vs average</span><span class="ts" style="font-size:22px">Above usual</span></div>
</div>
```

Generate at least 48 evenly spaced points so the arc looks smooth and continuous at 88dp. Keep the
row full-width and weight both direct children as shown; weighting only the interpretation column
shrink-wraps the whole composition against the left edge in the native renderer. Use it only when
the source defines a real range and the exact score remains visible. Do not use a ring for an
unbounded quantity or invent a denominator.

**Categorical band scale** — for a value with a real ordered band model, use a compact segmented
line to show where the current band sits. This is not a generic progress bar: the source or domain
must define the bands. Keep the exact value and current band in text, and use one semantic colour
only on the active segment.

```html
<div class="row" style="width:100%"><span class="tl" style="flex:1">Level 3</span><span class="warn" style="font-size:22px;flex:1;text-align:right">Elevated</span></div>
<div style="display:flex;gap:4px;height:8px"><div style="flex:1;height:8px;background:#78BEFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#78BEFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#F88617;border-radius:4px"></div><div style="flex:1;height:8px;background:#33FFFFFF;border-radius:4px"></div><div style="flex:1;height:8px;background:#33FFFFFF;border-radius:4px"></div></div>
```

Use two to seven segments. Do not invent thresholds, use a rainbow, or omit the textual band;
colour alone cannot carry the answer.

**Badge** — `<span class="badge bg-warn" style="font-size:22px">Delayed</span>`. Use at most one per card; a plain `warn`
word is usually calmer and reads faster.

**Divider** — `<hr>`. Only when it genuinely helps scanning. Usually it does not.

## Density

L1 answers one question. The wearer is looking at this for about a second, often while walking.

- One hero value, or a few rows. Never both at length.
- Six lines below the header is the ceiling, and only for short two-line entries. Anything denser
  is a card trying to be L2. Prose that wraps counts every line it costs.
- Text width varies substantially by glyph. Treat roughly 40 characters as a review trigger, not
  an automatic reason to abandon a horizontal composition; check the row on a compatible device, when available, and change it
  only if it actually wraps or clips.
- Controls, explanations, long lists, article bodies and navigation all belong in L2.

## Never blank

A card that renders nothing looks like a bug in the glasses, not a quiet moment in your app. Every
widget needs three fallbacks, each still a complete card with its header:

- **Empty** — "No items", "All clear".
- **Stale** — show what you have plus `Updated 9:41` in `ts`, or `Stale` in `warn`.
- **Error** — one short line. The card still taps through to L2.
