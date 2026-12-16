# Information-shape archetypes

Choose an archetype from the relationship among the answer's values. Topics do not map to
archetypes: the same domain may need a value, list, alert, or trend depending on the primary
question.

Prepend the canonical SVG header from `SKILL.md` to every body below. Keep the body inside one
`div.col`; that wrapper supplies the native 8dp vertical rhythm.

## Selection

| The answer is… | Archetype | `--archetype` |
|---|---|---|
| one current number or state | One value | `one-value` |
| a bounded level, or movement toward a known target | Progress | `progress` |
| several individually useful items | Short list | `short-list` |
| several equally important facts about one object | Fact rows | `fact-rows` |
| the presence or absence of a consequential exception | Alert | `alert` |
| one number plus meaningful direction | Trend | `trend` |

Use this precedence when two appear to fit:

1. If the product exists to report exceptions, use Alert.
2. If individual items change what the wearer does, use Short list instead of reducing them to a
   count.
3. If a bounded level or progress toward a wearer-relevant target is the answer, use Progress.
4. If direction changes the meaning of a number, use Trend.
5. If two to four facts are peers, use Fact rows.
6. Otherwise use One value.

A bounded count still wins when the other values merely qualify it. For example, a capacity of
`5 of 12` plus price and distance is a Progress answer with compact context, not three peer facts.
Use Fact rows only when no one fact carries the decision.

If the answer does not fit the selected slot, the selection is wrong. Do not demote the real answer
to L2 simply to preserve a layout choice.

## One value

Use when one current number or state dominates a brief view.

**Slots:** hero value; optional visual primitive; optional context line or one supporting row with
up to two compact facts.

```html
<div class="col">
  <span class="tl">PRIMARY VALUE</span>
  <span class="ts" style="font-size:22px">INTERPRETIVE CONTEXT</span>
</div>
```

- Attach the unit to the value.
- Context must change the interpretation: time measured, range, comparison, or what comes next.
- Drop context that merely repeats the value.
- If a short related metric adds useful timing, status, cause, or confidence, preserve it. One value
  means one dominant answer, not one surviving datum.
- If two secondary values are comparable rather than explanatory, do not concatenate them into a
  context sentence. Use an aligned row or the Current / next pattern in `visual-examples.md`.
- A compact decomposition grid is compatible with One value when it proves how the leading
  derived answer follows from reachable inputs. Keep it as one arithmetic relationship and do not
  mix in unrelated peer facts.
- Prefer an open supporting row to a tinted full-width container. Add a nested surface only when
  it represents a distinct semantic group that whitespace and alignment cannot express.

## Progress

Use when a bounded level or movement toward a known target is the answer. Capacity, quota, and
remaining resource all qualify when the ratio itself changes what the wearer does.

**Slots:** human-readable ratio; progress bar; context; optionally a few remaining items.

```html
<div class="col">
  <span class="tl">3 of 5</span>
  <div style="height:8px;background:rgba(255,255,255,0.25);border-radius:4px"><div style="width:60%;background:#78BEFF;border-radius:4px"></div></div>
  <span class="ts" style="font-size:22px">2 remaining in this window</span>
</div>
```

- The bar intentionally repeats the ratio visually; do not also print a percentage.
- Supporting rows show what remains, not what is already complete.

## Short list

Use for two or three individually useful items. Rank them by urgency, relevance, or the ordering
intrinsic to the data—not insertion order.

**Slots:** up to three rows or two paired entries; optional overflow footer.

Aligned-row form:

```html
<div class="col">
  <div class="row" style="width:100%"><span style="font-size:22px;flex:1">PRIMARY ITEM</span><span class="ts" style="font-size:22px;flex:1;text-align:right">METADATA</span></div>
  <div class="row" style="width:100%"><span style="font-size:22px;flex:1">PRIMARY ITEM</span><span class="ts" style="font-size:22px;flex:1;text-align:right">METADATA</span></div>
  <div class="row" style="width:100%"><span style="font-size:22px;flex:1">PRIMARY ITEM</span><span class="ts" style="font-size:22px;flex:1;text-align:right">METADATA</span></div>
</div>
```

Two-line-entry form for longer items:

```html
<div class="col">
  <div><span style="font-size:22px">PRIMARY ITEM THAT MAY WRAP</span><span class="ts" style="font-size:22px">SOURCE OR AGE</span></div>
  <div><span style="font-size:22px">PRIMARY ITEM THAT MAY WRAP</span><span class="ts" style="font-size:22px">SOURCE OR AGE</span></div>
</div>
```

- Left text identifies the item; the right column carries the comparable value.
- Use the aligned-row form whenever each item and its compact metadata fit on one line. It uses the
  available width efficiently. At the 600dp target, an item up to 26 characters beside metadata up
  to 8 characters is a native-tested safe starting point; do not stack that pair. For text outside
  that bound, check on a compatible device rather than guessing from total character count. Reserve two-line
  entries for a row that demonstrably wraps or for
  metadata substantial enough to deserve its own line; do not stack every short date or metric
  underneath by habit.
- If every trailing value is identical, lift it into shared context or remove it.
- The leading cell identifies the item. Avoid scaffolding such as `Next / Then / Then`; put the
  actual names or absolute times in the stable column.
- For an ordered schedule, default to vertical aligned rows when any item has its own delay, place,
  owner, or other decision-relevant metadata. A horizontal strip is for terse peer checkpoints,
  not a way to save height; if used, every cell must have equal width and deliberate internal
  alignment.
- Use rank, direction, or state markers only when they encode real information.
- No checkboxes or control glyphs. The card itself is the only tap target.

## Fact rows

Use when two to four facts about one object are equally important.

**Slots:** two to four label/value rows.

```html
<div class="col">
  <div class="row" style="width:100%"><span class="ts" style="font-size:22px;flex:1">LABEL</span><span style="font-size:22px;flex:1;text-align:right">VALUE</span></div>
  <div class="row" style="width:100%"><span class="ts" style="font-size:22px;flex:1">LABEL</span><span style="font-size:22px;flex:1;text-align:right">VALUE</span></div>
  <div class="row" style="width:100%"><span class="ts" style="font-size:22px;flex:1">LABEL</span><span style="font-size:22px;flex:1;text-align:right">VALUE</span></div>
</div>
```

- Labels are dim because they are predictable; changing values are bright.
- Keep row order stable across refreshes.
- Rank the facts by action value before choosing this shape. If one matters much more, promote it
  to One value, Progress, or Alert and keep at most one compact supporting fact.
- Do not append a loose context line; fold it into the relevant value or omit it.

## Alert

Use when the card exists primarily to reveal a consequential exception.

**Slots:** highest-severity state; optional detail; optional categorical scale when the source
defines ordered severity bands.

```html
<div class="col">
  <span class="tl neg">SHORT CONSEQUENTIAL STATE</span>
  <span class="ts" style="font-size:22px">OPTIONAL DETAIL</span>
</div>
```

The normal state is calm and explicit:

```html
<div class="col"><span class="ts" style="font-size:22px">All clear</span></div>
```

- Show the worst condition only; details live in L2.
- Give a short status or severity token hero scale. If the condition itself is long, use 22px bold
  and keep the detail secondary rather than forcing a wrapped hero.
- Keep the header icon stable between normal and exceptional states.
- Do not colour the all-clear state green. Neutral is appropriately quiet.

## Trend

Use when direction changes the meaning of one current number.

**Slots:** current value and signed change; optional compact bar graph; named window.

```html
<div class="col">
  <div class="row" style="width:100%"><span class="tl" style="flex:1">CURRENT VALUE</span><span class="pos" style="font-size:22px;flex:1;text-align:right">▲ CHANGE</span></div>
  <span class="ts" style="font-size:22px">WINDOW</span>
</div>
```

Add the compact CSS bar graph from `render-contract.md` between the metric row and window only
when ordered shape is part of the primary answer. A chart is not automatic for finance and is
not exclusive to finance; the information determines it.

- Markets conventionally colour signed movement. In other domains, use colour only when the value
  crosses a meaningful action threshold.
- The graph remains subordinate to the current value.
- No axes, legends, exact per-bar labels, or multiple series.

## Custom

Use `custom` only when none of the six shapes can express the primary answer—not because a
novel layout seems more decorative. Preserve the canonical header, body rhythm, typography,
colour rules, density, and all fallback states. Add a dropped HTML comment explaining why:

```html
<!-- custom: the answer requires a two-sided comparison that no standard shape carries -->
```

## Fallback states

Every archetype needs:

| State | Body |
|---|---|
| Empty | one calm `ts` line saying nothing is available |
| Stale | last known answer plus an update time, or a warning if stale data would mislead |
| Error | one short `ts` or `warn` line; no status code or stack trace |

Keep the same SVG header and `div.col` body in every state. Validate with `--state empty`,
`--state stale`, or `--state error` so the compact fallback contract replaces the normal
archetype's minimum slots.

## Time in cached cards

L1 is cached on the client. Do not display a countdown, a relative age, or a rolling wait such as
`in 20m`, `8m ago`, `6m left`, or `18–25 min`. Convert it server-side to an absolute event time,
deadline, start time, or time range before emitting HTML. Completed durations such as sleep length
are not countdowns and may remain durations.
