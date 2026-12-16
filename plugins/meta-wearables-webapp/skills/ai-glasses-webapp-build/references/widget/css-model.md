# HTMLLite native CSS model

This is a model of supported HTMLLite styles, not a stylesheet. Use the documented classes and
inline properties on the fragment. The glasses render them as native views.

## What the card roughly looks like

```css
/* Conceptual only — do not emit this block. */
.system-card {
  background: system-material;
  border-radius: system-medium;
  padding: 24dp;
}
.row { display: flex; flex-direction: row; align-items: center; gap: 12dp; }
.col { display: flex; flex-direction: column; gap: 8dp; }
.tp { font-size: 24sp; font-weight: 700; color: primary; }
.tl { font-size: 32sp; font-weight: 700; color: primary; }
.body { font-size: 22sp; color: primary; }
.ts { color: secondary; }
.ta { color: accent; }
.pos { color: positive; }
.neg { color: negative; }
.warn { color: warning; }
```

The host owns `.system-card`. The fragment owns only its content. This block exists so the model
can reason visually about relative scale and rhythm before writing markup.

## Layout API

| Authoring form | Native effect | Use |
|---|---|---|
| `class="row"` | horizontal layout, vertically centred, 12dp child gap | headers, paired metrics, aligned rows |
| `class="col"` | vertical layout, 8dp child gap | primary body rhythm, grouped content |
| `style="display:flex"` | horizontal native layout | custom rows when `.row` is insufficient |
| `flex-direction:column` | vertical native layout | custom vertical group |
| `justify-content:space-between` | weighted separation | two-sided composition |
| `gap:Npx` | native child gap | use 4, 8, or 12px |
| `display:grid;grid-template-columns:repeat(2,1fr)` | equal-width native columns | two comparable metrics or entities |
| `width:100%` | fill the available card content width | distributed rows, comparison grids, progress tracks, and series |
| `flex:1` | consume remaining row width | labels, primary text, trailing values |
| `text-align:right` | end-align text | stable trailing metric column |

Prefer `.row` and `.col`. Use flex or a two-column grid when the relationship is genuinely clearer
side by side—not to reproduce arbitrary browser layouts.

Rows and grids are intrinsically sized unless their own width is specified. `flex:1`, equal grid
fractions, and `justify-content:space-between` distribute only width already offered by that
container; they do not make the container fill the card. When a body relationship is intended to
span the card, put `width:100%` on that row or grid. Give both direct children of a two-zone row
`flex:1`. Do not stretch a lone scalar merely to occupy space.

## Text API

Use `tp`, `tl`, and explicit `font-size:22px` for the core scale. Inline `font-weight:700`,
`text-align:right|center`, and `opacity:0..1` are mapped. Browser font families, line-height,
letter-spacing, transforms, and text decoration are not.

## Small visual components

### Semantic rail

A narrow rail can distinguish categories or repeated entries. SVG geometry must be wrapped before
placing it in a row so the row mapper preserves its dimensions.

```html
<div class="row">
  <div><svg width="4" height="24" viewBox="0 0 4 24"><rect x="0" y="0" width="4" height="24" rx="2" fill="#78BEFF" /></svg></div>
  <div style="flex:1"><span style="font-size:22px">PRIMARY ITEM</span><span class="ts" style="font-size:22px">METADATA</span></div>
</div>
```

Use rails only when they distinguish category, source, priority, or state. They are not mandatory
bullets.

### Inset group

Nested generic `div` elements can carry a small background, border radius, and padding. This is a
local grouping surface, never a second full-card frame.

```html
<div style="background:rgba(255,255,255,0.08);border-radius:8px;padding:8px">
  <span style="font-size:22px">Grouped value</span>
</div>
```

Use at most one inset group and only when it separates a distinct secondary cluster. Do not wrap
the card's only hero and its caption in an inset: that creates a card inside a card and weakens the
system surface. Prefer the open card for a single hero; use whitespace to establish hierarchy.
If the same secondary facts remain understandable as an open row, do not add a background. A
full-width tinted strip at the bottom often reads as an accidental footer or a second card rather
than meaningful grouping.

### Accent group

```html
<div style="border-left:3px solid #78BEFF;padding:0px 8px">
  <span style="font-size:22px">Primary item</span>
  <span class="ts" style="font-size:22px">Context</span>
</div>
```

The accent colour must encode a stable category or state. Do not colour every group differently
without meaning.

### Badge

```html
<span class="badge bg-warn" style="font-size:22px">Delayed</span>
```

Badges map to native tags. Use at most one; routine state belongs in plain text.

### Relationship connector

A compact domain-shaped connector can show two reachable endpoints, stages, or explicit states.
Build it from a full-width row, endpoint text, a fixed thin `div` line, and an optionally wrapped
simple SVG. This is the same native layout and geometry API used elsewhere, not a browser canvas.
Use it only when the connector communicates direction or transition faster than prose; never add
an endpoint merely to complete the picture. See `visual-examples.md` for the canonical pattern.

### Progress and bar graphs

Use the exact patterns in `render-contract.md`. They are detected before generic layout and rebuilt
as native views.

## Supported surface properties

On nested content groups, the mapper recognizes:

- `background` with an approved solid/rgba colour or simple `linear-gradient`;
- `border-radius`;
- `padding` with one or two pixel values;
- `border-left` and `border-top` with a solid colour;
- fixed `width`/`height` for simple geometry;
- `opacity`.

These are capabilities, not a decoration checklist. The system card already provides the main
material, inset, and corners. Never wrap the whole fragment in another background or `.card`.

## What does not behave like browser CSS

- There is no cascade, selector matching, media query, pseudo-element, positioning, animation, or
  responsive browser layout.
- Unknown properties are ignored.
- Direct SVG children in rows lose explicit dimensions; wrap them in a plain `div`.
- `rect` in inline SVG supports fill but not stroke; use `line` elements for an outline.
- Network images do not load. Data images are fixed at 180dp and normally too large for L1.
- Complex nesting can measure differently from a browser. Check new compositions on a compatible device when available.
