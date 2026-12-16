# Copyright (c) Meta Platforms, Inc. and affiliates.
# All rights reserved.
#
# This source code is licensed under the BSD-style license found in the
# LICENSE file in the root directory of this source tree.

"""Validate a Widget decision record, and assert the choice is repeatable.

The card checker can tell you the markup is legal. It cannot tell you the skill
picked the right question, or that it would pick the same one twice. The decision
record makes that part inspectable; this script checks it is internally coherent
and lets you pin the expected outcome.

Usage:
    python3 check_decision.py widget-decision.json
    python3 check_decision.py widget-decision.json --expect short-list
    python3 check_decision.py a.json b.json --compare

Exit code is 0 when the record holds up, 1 otherwise.

Pure standard library.
"""

from __future__ import annotations

import argparse
import json
import sys

ARCHETYPES = {
    "one-value",
    "progress",
    "short-list",
    "fact-rows",
    "alert",
    "trend",
    "custom",
    # A refusal is a decision and deserves a record: the funnel ran, every
    # candidate died, and no card was built. Without this the outcome is
    # unrepresentable, so refusals go unrecorded and cannot be diffed or asserted.
    "none",
}

# A "device" bucket is data the card cannot see.
BUCKETS = {"public", "baked", "device"}

# Candidate outcomes, in the order they are applied.
VERDICTS = {"chosen", "unreachable", "not-news", "no-change", "lost-tiebreak"}

REQUIRED = [
    "skill_version",
    "data_bucket",
    "candidates",
    "sentence",
    "archetype",
    "composition_candidates",
    "visual_treatment",
    "visual_anchor",
]

VISUAL_ANCHORS = {
    "hero",
    "progress",
    "series",
    "ordered-list",
    "comparison",
    "exception",
}


def fail(problems: list[str], message: str) -> None:
    problems.append(message)


def check_shape(record: dict, problems: list[str]) -> None:
    for key in REQUIRED:
        if key not in record:
            fail(problems, f"missing required field: {key}")

    bucket = record.get("data_bucket")
    if bucket is not None and bucket not in BUCKETS:
        fail(problems, f"data_bucket {bucket!r} is not one of {sorted(BUCKETS)}")

    archetype = record.get("archetype")
    if archetype is not None and archetype not in ARCHETYPES:
        fail(problems, f"archetype {archetype!r} is not one of {sorted(ARCHETYPES)}")

    anchor = record.get("visual_anchor")
    if anchor is not None and anchor not in VISUAL_ANCHORS:
        fail(
            problems, f"visual_anchor {anchor!r} is not one of {sorted(VISUAL_ANCHORS)}"
        )

    sentence = record.get("sentence", "")
    if sentence and sentence.count(".") > 1:
        fail(problems, "sentence must be exactly one sentence")
    if sentence and "brief view" not in sentence.lower():
        fail(
            problems,
            "sentence should say what the user needs to know from a brief view",
        )


def check_candidates(record: dict, problems: list[str]) -> None:  # noqa: C901
    candidates = record.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        fail(
            problems,
            "candidates must be a non-empty list — Step 3 enumerates before choosing",
        )
        return

    if len(candidates) < 2:
        fail(
            problems,
            "only one candidate question was enumerated; Step 3 exists to stop the first "
            "salient fact winning by default",
        )

    chosen = [c for c in candidates if c.get("verdict") == "chosen"]
    if record.get("archetype") == "none":
        if chosen:
            fail(
                problems,
                f"archetype is 'none' but {len(chosen)} candidate(s) are 'chosen' — a refusal "
                "means every candidate died",
            )
    elif len(chosen) != 1:
        fail(problems, f"exactly one candidate must be 'chosen', found {len(chosen)}")

    for i, candidate in enumerate(candidates):
        verdict = candidate.get("verdict")
        if verdict not in VERDICTS:
            fail(
                problems,
                f"candidate {i}: verdict {verdict!r} not one of {sorted(VERDICTS)}",
            )
        if verdict != "chosen" and not candidate.get("why"):
            fail(problems, f"candidate {i}: a rejected candidate needs a 'why'")
        if not candidate.get("question"):
            fail(problems, f"candidate {i}: missing 'question'")
        bucket = candidate.get("bucket")
        if bucket is not None and bucket not in BUCKETS:
            fail(
                problems,
                f"candidate {i}: bucket {bucket!r} is not one of {sorted(BUCKETS)}",
            )


def check_coherence(record: dict, problems: list[str]) -> None:
    """Cross-field rules — where a record can be well-formed but self-contradictory."""
    bucket = record.get("data_bucket")
    candidates = record.get("candidates") or []
    chosen = next((c for c in candidates if c.get("verdict") == "chosen"), None)

    if record.get("archetype") == "none":
        return  # nothing was chosen, so the cross-field rules below do not apply

    if bucket == "device" and chosen:
        fail(
            problems,
            "data_bucket is 'device', so no question is answerable from a card — the chosen "
            "question must be re-framed against baked or public data, and the bucket updated",
        )

    # One app can span buckets -- public feeds, device-only read state. A candidate
    # may name its own bucket; the contradiction only stands when it does not.
    # Only "device" explains an unreachable candidate -- public or baked data is
    # reachable by definition -- so a wrong-but-valid bucket is a contradiction
    # of its own rather than a way to silence this rule.
    for i, c in enumerate(candidates):
        own = c.get("bucket")
        if c.get("verdict") == "unreachable" and own is not None and own != "device":
            fail(
                problems,
                f"candidate {i}: verdict is 'unreachable' but its bucket is "
                f"{own!r}, and {own} data is reachable from a card",
            )

    unexplained = [
        c
        for c in candidates
        if c.get("verdict") == "unreachable" and not c.get("bucket")
    ]
    if unexplained and bucket == "public":
        fail(
            problems,
            "a candidate was dropped as unreachable, but data_bucket says everything is "
            "public — either the record's bucket is wrong, or give that candidate its own "
            '"bucket" naming what it needed and could not reach',
        )

    if record.get("archetype") == "custom" and not record.get("precedence_rule"):
        fail(
            problems,
            "a custom layout needs 'precedence_rule' explaining why none of the six fit",
        )

    if not record.get("left_out"):
        fail(
            problems,
            "'left_out' is empty — a widget that discards nothing is almost certainly "
            "showing too much",
        )

    compositions = record.get("composition_candidates")
    if not isinstance(compositions, list) or len(compositions) < 2:
        fail(
            problems,
            "composition_candidates must contain at least two materially different visual plans",
        )

    treatment = str(record.get("visual_treatment", "")).strip().lower()
    if treatment == "none" and not record.get("why_no_visual_treatment"):
        fail(
            problems,
            "visual_treatment is 'none' without why_no_visual_treatment explaining why geometry would not help",
        )

    anchor = record.get("visual_anchor")
    expected_anchor = {
        "progress": "progress",
        "short-list": "ordered-list",
        "alert": "exception",
    }.get(record.get("archetype"))
    if expected_anchor and anchor != expected_anchor:
        fail(
            problems,
            f"{record.get('archetype')} cards require visual_anchor {expected_anchor!r}, got {anchor!r}",
        )
    if treatment == "none" and anchor not in {"hero", "exception"}:
        fail(
            problems,
            "visual_treatment 'none' is coherent only with a hero or exception anchor",
        )


def load(path: str) -> dict:
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def validate(path: str, expect: str | None) -> int:
    record = load(path)
    problems: list[str] = []
    check_shape(record, problems)
    check_candidates(record, problems)
    check_coherence(record, problems)

    if expect and record.get("archetype") != expect:
        problems.append(
            f"expected archetype {expect!r} but the record says {record.get('archetype')!r} — "
            "the decision is not reproducing"
        )

    if problems:
        for problem in problems:
            print(f"ERROR  {path}  {problem}")
        print(f"\n{path}: {len(problems)} problem(s)")
        return 1

    if record["archetype"] == "none":
        print(f"OK  {path}: no card — {record['sentence']}")
        return 0
    print(f"OK  {path}: {record['archetype']} — {record['sentence']}")
    return 0


def compare(paths: list[str]) -> int:
    """Diff the decisions from repeated runs on the same app."""
    records = [(p, load(p)) for p in paths]
    archetypes = {r.get("archetype") for _, r in records}
    sentences = {r.get("sentence") for _, r in records}

    for path, record in records:
        print(f"{path}\n  {record.get('archetype')}  {record.get('sentence')}")

    if len(archetypes) == 1 and len(sentences) == 1:
        print("\nrepeatable: same archetype and same question across all runs")
        return 0
    if len(archetypes) == 1:
        print(
            f"\npartly repeatable: archetype is stable ({archetypes.pop()}) but the "
            "question was worded differently — usually harmless"
        )
        return 0
    print(
        f"\nNOT repeatable: archetypes differ {sorted(a or '?' for a in archetypes)} — "
        "the elimination steps let two answers through"
    )
    return 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate a Widget decision record.")
    parser.add_argument("paths", nargs="+", help="decision record(s)")
    parser.add_argument(
        "--expect", choices=sorted(ARCHETYPES), help="assert the archetype"
    )
    parser.add_argument(
        "--compare",
        action="store_true",
        help="diff records from repeated runs instead of validating them",
    )
    args = parser.parse_args(argv)

    if args.compare:
        if len(args.paths) < 2:
            print("--compare needs at least two records", file=sys.stderr)
            return 1
        return compare(args.paths)

    status = 0
    for path in args.paths:
        status |= validate(path, args.expect)
    return status


if __name__ == "__main__":
    sys.exit(main())
