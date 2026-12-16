# Visual language and reference examples

These synthetic examples illustrate how to organize a card after choosing its answer. Borrow a
layout when the data has the same relationship (scalar, bounded, ordered, comparative,
exceptional, or trending), not because your app shares its topic. Use your own labels and data.

## Composition grammar

Every card has three layers:

1. **Identity:** a simple 24dp SVG icon and a stable category or product title.
2. **Answer:** the one value, state, trend, or small set the wearer came to see.
3. **Context:** only information that changes how the answer is interpreted.

The answer owns most of the visual emphasis. Context recedes. Do not add a fourth layer of
explanation; the whole card opens L2 for detail.

## Choose by information shape, not topic

| Information shape | Composition | Transferable examples |
|---|---|---|
| One current value dominates | Large hero, then one dim context line | temperature, balance, ETA, score difference, sensor reading |
| Movement toward a known target | Hero ratio, compact progress bar, one context line | battery, quota, completion, fundraising, storage |
| Several peers must be scanned | Two or three aligned rows with one stable trailing column | departures, deliveries, bids, devices, rankings |
| A few long items matter | Full-width item followed by a dim metadata line | headlines, messages, incident summaries |
| One object has several equally important facts | Repeated dim-label / bright-value rows | vehicle, shipment, reservation, machine, room |
| An exception is the point | One calm or semantic state line; optional detail | security, outage, threshold breach, missed deadline |
| One number is moving | Value and signed change; optionally a compact bar graph | price, demand, latency, energy, audience |

The examples in the last column are deliberately mixed. A composition is reusable because the
relationship among values is the same, not because the subject matter matches.

After choosing the composition, make a separate visual-treatment decision. Progress, bars, rails,
entity marks, badges, and compact grids are not ornaments: use one when its geometry lets the
wearer recognize level, shape, grouping, identity, or state fast enough to understand. If none does,
write down `none` and rely on typography; do not arrive at a text-only card by inertia.

Generate two thumbnail-level composition candidates before writing the fragment. They must differ
in hierarchy or geometry, not wording. Compare the alternatives at the target display size and choose one. If the proposed
"after" card is the same label/value table with a different icon, the composition pass failed.
Do not choose the more complex candidate merely because it uses more components. A simple hero and
two quiet support lines is purpose-designed when it answers faster than a grid, surface, or chart.

## Repair weak but valid cards

Most mediocre cards are structurally valid. Repair the structure instead of decorating it:

| Weak silhouette | Stronger move |
|---|---|
| several `Label  Value` rows | promote the decision-changing value; compress one qualifier below |
| two same-size status sentences | make the short status or severity the hero; subordinate cause and owner |
| `current · next` in one line | use two aligned columns so the comparison is visible |
| bounded count plus prose | show the count, its bar, then one consequence line |
| named competitors reduced to a delta | preserve both identities in opposing columns; state the lead below |
| ordered items summarized into prose | use aligned rows, a meaningful rail, or a short series |
| actionable schedule compressed into an uneven strip | use vertical rows with a stable time column; reserve horizontal cells for terse peers |
| long band or state phrase squeezed beside a number | let the number lead and put the full interpretation beneath it |
| two entities across current and expected states | use a compact comparison matrix, not a floating delta |
| named endpoints described as prose | use a compact connector when endpoint identity and direction are part of the answer |
| derived result with its inputs discarded | use a compact decomposition when seeing the arithmetic increases trust |
| a small count drawn as a continuous percentage | use one segment per real unit when the total is small |
| a trend with no temporal grounding | label the first and last time, or the peak, in one quiet row |
| secondary facts inside a full-width tinted box | remove the surface unless the facts form a distinct semantic group |
| hero, grid, and trailing row mixed together | choose one alignment system for the supporting information |
| icon changed, body unchanged | composition has not improved; revisit hierarchy or geometry |

Use middots inside compact metadata, not to hide a relationship that deserves layout. An owner
and an absolute start time can be metadata; a current value and its threshold should occupy two
columns.

## Reusable composition moves

- **Hero + qualifier:** one large answer; one short line that explains its consequence. Do not
  prepend a label the title already supplies.
- **Hero + opposing value:** large current value on the left and a signed comparison or threshold
  on the right. Use for recovery, score, utilization, and other values whose comparison matters.
- **Bounded capacity:** human-readable numerator/denominator, a native progress bar, then price,
  location, or remaining work as one compact line.
- **Bounded score + interpretation:** a continuous radial progress graphic beside a comparison or
  qualitative band, with one supporting line below. Use only for a real bounded scale; see
  `render-contract.md`.
- **Ordered time strip:** two or three absolute times in aligned rows. The first exceptional time
  may carry warning colour; do not label the rows `Next / Then / Then`. Default to vertical rows
  when one time has delay, platform, owner, or other item-specific metadata. Use a horizontal strip
  only when all entries are terse peers; make the container full-width, give each cell equal width,
  and centre or otherwise deliberately align every cell so the last column does not look stranded.
- **Two-sided comparison:** when two named entities share the same metric, use two compact rows
  with names left and values right; do not use side-by-side mini-cards. Use equal columns when
  comparing differently named measures such as current versus threshold. Make the likely outcome
  or gap explicit without turning it into a paragraph.
- **Shape + current value:** current number and direction above a short bar series, with an
  absolute or fixed window label below.
- **Categorical position:** current value and named band above a short segmented scale, with cause
  or outlook below. Use only when the band boundaries are authoritative.
- **Exception:** one high-signal state line and one consequence/owner line. Omit routine fields.
- **State + cause + outlook:** a dominant state or reading followed by one supporting row with the
  causal driver on the left and an absolute expected change on the right. Keep both when one
  explains the state and the other changes timing.
- **Summary + ranked rows:** when both list cardinality and individual items matter, place a compact
  summary above two or three aligned rows. Accent only the first-ranked item's metadata, and only
  when its rank is meaningful.
- **Two-state comparison matrix:** for the same two entities measured now and later, use a compact
  three-column grid: row label, first entity value, second entity value. Follow it with one short
  implication or confidence line.
- **State + evidence:** use the source's actual state as the hero, then show the magnitude or active
  phase and one compact owner/time pair. Do not replace evidence with an inferred verdict.
- **Current / next:** two equal columns with small dim labels and bright values, followed by one
  absolute deadline or consequence. This transfers to any current/threshold, current/next, or
  actual/expected relationship.
- **Endpoint connector:** two short, source-provided endpoint or state identifiers separated by a
  thin line and optional semantic SVG. Use for a route, transfer, handoff, or explicit before/after
  transition when direction matters. The familiar silhouette may echo a ticket, route map, or
  process diagram, but it must not invent missing endpoints or become decorative illustration.
- **Calculation/decomposition:** a leading derived answer followed by two or three equal cells that
  expose the compact operands or remainder. Use only when the arithmetic answers “how much is
  usable, covered, or left” and the visible inputs help the wearer verify it. This is one
  relationship, not permission to arrange unrelated facts as a dashboard.

Use one of these moves as a starting point, then adapt it to the information. Combining several
moves usually produces a dashboard, not a widget.

### Current / next example

```html
<div class="col">
  <div style="display:grid;width:100%;grid-template-columns:repeat(2,1fr);gap:12px">
    <div><span class="ts" style="font-size:22px">Current</span><span class="tl">68</span></div>
    <div><span class="ts" style="font-size:22px">Threshold</span><span class="tl">90</span></div>
  </div>
  <span class="ts" style="font-size:22px">Window closes 9:00 PM</span>
</div>
```

The labels are justified here because they distinguish two otherwise ambiguous values. Do not
use this pattern for unrelated facts.

### Two-sided comparison example

```html
<div class="col">
  <div class="row" style="width:100%"><span style="font-size:22px;flex:1">Option A</span><span class="tl" style="flex:1;text-align:right">42</span></div>
  <div class="row" style="width:100%"><span style="font-size:22px;flex:1">Option B</span><span class="tl" style="flex:1;text-align:right">47</span></div>
  <span class="neg" style="font-size:22px">Projected gap: 5</span>
</div>
```

Preserve the identities and align the shared metric. A delta alone makes the wearer reconstruct
what is being compared; two large side-by-side columns often leave an awkward empty middle.

## Hierarchy

- The icon and title form one quiet header. They identify the card; they do not compete with its
  answer.
- Use one dominant answer shape. Do not put a hero, four fact rows, and a chart on one card.
- Rank all available facts before composing. If one fact changes the next action more than the
  others, promote it to the hero and compress the rest into one supporting row. Do not default to
  a table merely because several fields are available.
- Primary text is bright. Labels, timestamps, units already implied by a hero, and provenance are
  secondary.
- Prefer two or three excellent rows. More content belongs in L2.
- Let the content determine the card height. Do not add filler to make unrelated cards match.

## Alignment and rhythm

- Repeated rows use identical structure and stable baselines.
- A long categorical phrase belongs on a full-width supporting line when pairing it with a compact
  hero would wrap, stagger baselines, or make the two halves feel unrelated.
- Values such as times, dates, prices, scores, and states occupy one trailing column.
- A row's left side identifies the thing; its right side carries the comparable metric.
- Two-line entries bind the primary line to its metadata, then add separation before the next
  entry. Do not give every line equal spacing.
- Use a marker only when it encodes state, rank, or direction. Uniform decorative bullets add
  noise.
- Do not assemble a small dashboard from a hero, a label-over-value grid, and a separate fact row.
  Supporting facts should share one alignment spine. If labels are already obvious from their
  values or sentence, remove the scaffolding.
- Do not trade an immediate answer for visible information count. A secondary fact belongs only
  when the wearer can absorb it without first parsing a form-like layout.
- Judge the full card, not a mental crop around its content. A multi-value, comparative, bounded,
  or distributed body fails when all useful content collapses against one side and leaves a large
  uninterrupted band on the other. A genuinely scalar hero or exception may remain left-aligned.
- A sparse card is not automatically a disciplined card. If the source has a second fact that
  changes action, timing, confidence, or interpretation, preserve it and use the unused horizontal
  space. Minimalism removes redundancy, not information.
- For a short hero plus one compact peer, use a row with `width:100%` and `flex:1` on both sides. For two
  compact peers, use an equal two-column grid. For a list of short item/metadata pairs, keep each
  pair on one aligned row.
- Edge-align ordinary supporting pairs: the left cell starts at the left spine and the right cell
  ends at the right spine. Centre two columns only when a shared axis carries meaning. Otherwise
  the labels and values float toward the middle and the card loses its visual frame.
- Equal fractions do not guarantee balanced composition: explicitly align content inside every
  horizontal cell. When only the first item needs a second line, prefer vertical rows rather than
  leaving the other cells visually hollow.

## Domain-shaped relationship diagrams

A widget may borrow a recognizable domain silhouette when that silhouette encodes the data
relationship. This is a visual grammar, not a library of topic templates. Good uses include two
endpoint identifiers connected by direction, several named stages on one path, or an explicit
before/after state. The endpoint text carries precision; the connector carries relationship.

```html
<div class="row" style="width:100%;gap:0">
  <span class="tl">FROM</span>
  <div class="row" style="flex:1;width:100%;justify-content:center;gap:0">
    <div style="flex:1;height:2px;background:#78BEFF"></div>
    <div><svg width="24" height="24" viewBox="0 0 24 24"><polyline points="2,14 22,7 15,15 15,20 12,17 8,19 10,15 2,14" fill="#78BEFF" stroke="#78BEFF" stroke-width="1" /></svg></div>
    <div style="flex:1;height:2px;background:#78BEFF"></div>
  </div>
  <span class="tl" style="text-align:right">TO</span>
</div>
```

Replace `FROM` and `TO` only with reachable identifiers. The semantic glyph can be an airplane,
arrow, vehicle, package, or another supported simple SVG when it clarifies the relationship. Keep
the diagram subordinate to the answer if the route itself is not the decision-changing fact.
The connector must visibly span the space between the endpoint zones, with the glyph attached to
or centred on the line. Do not accept a short line ending at a floating icon followed by a large
gap. Give the endpoints concise role labels when a wearer could mistake a route for a comparison;
subdue the prior/origin value and emphasize the current/destination value.

For repeated entries, a narrow wrapped SVG rail can make grouping legible without adding another
text column:

```html
<div class="row">
  <div><svg width="4" height="24" viewBox="0 0 4 24"><rect x="0" y="0" width="4" height="24" rx="2" fill="#78BEFF" /></svg></div>
  <div style="flex:1"><span style="font-size:22px">Primary item</span><span class="ts" style="font-size:22px">Source · age</span></div>
</div>
```

Use different rail colours only when they encode a stable category or state. `css-model.md`
documents the rest of the supported native layout and surface API.

## Colour and imagery

- Colour communicates semantics, not hierarchy. Size, weight, position, and grouping establish
  hierarchy; never colour a line merely because it is important.
- Start from white primary text, dim secondary text, and neutral blue data geometry. Use green only
  for a supported favorable change, red only for a supported failure or unsafe state, and orange
  only for a caution that needs attention now. A deadline, instruction, queue position, or future
  event is not automatically a warning.
- Choose the semantic state before choosing the colour. Record `neutral`, `positive`, `warning`, or
  `negative` and the source fact that justifies it. If no source-backed state exists, use no
  semantic colour.
- Use at most one semantic colour family per card. It may cover one coherent state cluster—for
  example, a failure label and the metric proving that failure—but not unrelated labels or
  metadata. Repeating colour across separate roles is a sign that it is substituting for hierarchy.
- Prefer a real inline SVG icon over a Unicode approximation. The renderer draws `line`, `rect`,
  `circle`, `polyline`, and `text`; it does not draw `path` or `g`.
- At 24dp, use few strokes and large negative spaces. Detail that works at 128px becomes visual
  noise in a header.
- Never ship a placeholder circle or square when the app has a recognizable category. A wrong
  metaphor is also worse than a neutral mark: for example, do not use a battery to mean sleep or
  recovery. Reuse a tested recipe from `icons.md` when one fits.

Canonical SVG header shape:

```html
<div class="row" style="margin-bottom:8px"><div><svg class="icon" data-icon="circle_outline_24" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="7" x2="12" y2="12" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="12" x2="16" y2="14" stroke="#FFFFFF" stroke-width="2" /></svg></div><span class="tp">Activity</span></div>
```

## Compact bar graphs

A bar graph is an optional subordinate primitive for **shape over a short ordered window**. Use it
when the rises, falls, spikes, or consistency are part of the primary answer. It can support a
Trend card for prices, demand, latency, energy, traffic, or any other ordered series.

Do not use a graph merely because the app has numbers. Do not add axes, legends, labels per bar, or
multiple series. State the current value and window in text; the graph communicates only shape.
Five to twelve bars and a height of 32–48dp work well.

```html
<div class="row" style="margin-bottom:8px"><div><svg class="icon" data-icon="chart_line_filled_24" width="24" height="24" viewBox="0 0 24 24"><polyline points="3,18 8,13 12,15 20,6" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="3" y1="20" x2="21" y2="20" stroke="#FFFFFF" stroke-width="2" /></svg></div><span class="tp">Demand</span></div>
<div class="col">
  <div class="row" style="width:100%"><span class="tl" style="flex:1">842</span><span class="pos" style="font-size:22px;flex:1;text-align:right">▲ 12%</span></div>
  <div style="display:flex;align-items:flex-end;height:40px;gap:4px"><div style="height:35%;background:#78BEFF;border-radius:2px"></div><div style="height:48%;background:#78BEFF;border-radius:2px"></div><div style="height:42%;background:#78BEFF;border-radius:2px"></div><div style="height:61%;background:#78BEFF;border-radius:2px"></div><div style="height:72%;background:#78BEFF;border-radius:2px"></div><div style="height:68%;background:#78BEFF;border-radius:2px"></div><div style="height:90%;background:#78BEFF;border-radius:2px"></div></div>
  <span class="ts" style="font-size:22px">Last 7 days</span>
</div>
```

Use the accent fill for a neutral series. Use positive, negative, or warning fill only when every
bar shares that semantic state. Do not make alternating bars decorative colours.

## Review

Use the [visual review checklist](visual-review.md) after validating all four fragments.
