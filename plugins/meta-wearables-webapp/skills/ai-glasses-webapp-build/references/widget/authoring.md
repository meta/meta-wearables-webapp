# Add an L1 widget to a web app

L1 is the small native card a wearer sees before opening the app. L2 is the full browser app that opens when the wearer selects the card. Build L2 with the normal web app workflow; do not run React or the UI Toolkit in L1. Widget support may be unavailable on some builds; feature-detect where available and keep the app usable without its widget.

## Choose what to show

1. Inspect the app's manifest, routes, data sources, and existing widget entries. Ask what the wearer opens the app to learn and how often that answer changes.
2. Check reachability before choosing a question. Public data or data your backend can read for an authenticated request can be rendered per request. Build-time facts can be baked into static HTML. Data held only in the app's browser storage is unavailable to L1. For signed-in data, read [Browser sessions and cookies](browser-session-and-cookies.md).
3. List two to four questions and choose one the wearer can answer at a glance and act on. Reject answers the card cannot read, answers the wearer already knows, and counts that hide the individual items that matter. If none survive, record why and do not add a widget.
4. Choose by the shape of the answer: one value, progress toward a known target, a short list, fact rows, an alert, or a trend. Use [archetypes](archetypes.md) for limits and tie-breaks. Sketch two genuinely different compositions; choose the clearer hierarchy or grouping, not just a different icon. Use [visual examples](visual-examples.md) for layout ideas, not for choosing the question.

## Compose and serve the card

Read the [render contract](render-contract.md), [supported styles](css-model.md), and [icon recipes](icons.md). Emit HTMLLite: a fragment with final values already present, no document wrapper, JavaScript, stylesheets, links, or controls. Only the whole card is tappable. Keep the system's card frame intact.

```html
<div class="row" style="margin-bottom:8px"><div><svg class="icon" data-icon="clock_outline_24" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="7" x2="12" y2="12" stroke="#FFFFFF" stroke-width="2" /><line x1="12" y1="12" x2="16" y2="12" stroke="#FFFFFF" stroke-width="2" /></svg></div><span class="tp">Workshop</span></div>
<div class="col">
  <span class="tl">Opens 9:30 AM</span>
</div>
```

Use a stable title and a wrapped 24×24 SVG in the header. Put the body in one `div.col`; it provides consistent spacing. Lead with the answer and keep only context that changes interpretation or identifies the subject. Use meaningful bars, comparisons or markers where they communicate real data; use semantic colour only for source-backed states. Set `width:100%` on rows that distribute space between children. Leave controls, history and explanations for L2.

- Implement **normal, empty, stale and error** responses with the same header and body structure. A missing or expired session gets an honest signed-out fragment, not a login document. Do not return an empty card.
- A client can cache the fragment. Use absolute local times or dates from real source timestamps (`Opens 9:30 AM`), not countdowns, ages or relative dates (`in 5 min`, `10 min ago`, `tomorrow`). If a source has no timestamp, omit the moving value or say the data may be stale. A completed duration is safe.
- Prefer a static `.html` file for stable data. Use an existing server endpoint if the information needs per-request rendering. Ask before adding a server function or durable store, publishing personal data, or changing a widget's identity or purpose. Escape untrusted text before inserting it into HTML. Never expose credentials or personal data in URLs, logs, static files or shared caches.

## Register it in the app manifest

Use the app's existing manifest. If there isn't one, create `manifest.webmanifest` with the app's metadata and add `<link rel="manifest" href="/manifest.webmanifest">` to the main document (adjust the URL if the app is deployed under a subpath). In the default Vite scaffold, put the manifest at `public/manifest.webmanifest` and a static card at `public/widgets/hours.html` so the production build copies them as-is. Do not serve the widget from the app's React router.

Add one entry to the manifest without replacing unrelated fields:

```json
{
  "widgets": [
    {
      "id": "workshop-hours",
      "name": "Workshop",
      "url": "widgets/hours.html",
      "l2_url": "index.html"
    }
  ]
}
```

The card URL must end in `.html`, be on the manifest's origin, and be reachable over public HTTPS without a preview or employee-only access gate. This does not make personalized data public: return a valid fallback fragment when the session cannot authorize it. In a local production preview, fetch the manifest URL and confirm it returns JSON with the intended `widgets` entry. Resolve `url` against the manifest URL and confirm the response is the fragment, not the SPA shell. On a compatible device, verify that `l2_url` opens the intended app screen. When updating an existing widget, preserve `id`, `url`, and `l2_url` and replace the card in place; do not append a near-duplicate.

## Record and validate the decision

Write `widget-decision.json` in the app. Record the installed plugin version in `skill_version` when known, the source bucket (`public` for request-time data, including an authenticated backend; `baked` for build-time facts; `device` for unreachable browser-only data), candidates and outcomes, the winning answer, why it won, both compositions, the visual treatment and what stays in L2. Use an honest `none` archetype when no useful answer is reachable.

```json
{
  "widget_id": "workshop-hours",
  "skill_version": "128.1.2",
  "data_bucket": "baked",
  "candidates": [
    {"question": "When does the workshop open?", "verdict": "chosen"},
    {"question": "How many tools are there?", "verdict": "no-change", "why": "Does not help the wearer plan a visit"}
  ],
  "sentence": "The user needs to know when the workshop opens from a brief view.",
  "archetype": "one-value",
  "precedence_rule": "Opening time changes when to leave",
  "composition_candidates": ["Opening time as a hero", "Compact two-row schedule"],
  "visual_treatment": "Text hero for one absolute time",
  "visual_anchor": "hero",
  "left_out": ["Full weekly schedule", "Tool inventory"]
}
```

Run the bundled checkers with Python 3 (standard library only). Set `BUILD_SKILL` to the directory containing the installed `ai-glasses-webapp-build/SKILL.md` and replace the example file paths and archetype with yours:

```sh
python3 "$BUILD_SKILL/scripts/widget/check_l1.py" normal.html --archetype one-value --state normal
python3 "$BUILD_SKILL/scripts/widget/check_l1.py" empty.html --archetype one-value --state empty
python3 "$BUILD_SKILL/scripts/widget/check_l1.py" stale.html --archetype one-value --state stale
python3 "$BUILD_SKILL/scripts/widget/check_l1.py" error.html --archetype one-value --state error
python3 "$BUILD_SKILL/scripts/widget/check_decision.py" widget-decision.json
```

Fix errors and review warnings. The markup checker validates compatibility, not manifest wiring, authentication, visual quality, or correctness of the source values. Test those separately. If you have a compatible device, test the four states and tap-through there; desktop browser rendering cannot reproduce the native layout. Use [visual review](visual-review.md) to check hierarchy, clipping, and readability with screenshots if available. Report the selected answer, data and freshness, validation results, and any device or visual checks you could not run.
