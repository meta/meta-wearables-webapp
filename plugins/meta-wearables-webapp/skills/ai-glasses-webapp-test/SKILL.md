---
name: ai-glasses-webapp-test
description: "Run the complete deterministic quality gate for a Meta Ray-Ban Display glasses web app: package/UI-toolkit checks, typecheck, production build, responsive viewport containment, local performance smoke checks, Playwright interaction, accessibility, sensors, and screenshots."
argument-hint: "[app-directory]"
---

# Test a Meta glasses web app

Run:

```sh
node <this-skill>/scripts/check-webapp.mjs <app-directory>
```

The gate verifies the locked app dependency tree and skips package installation
when it is already complete. If modules are absent, it uses `npm ci` against
the committed lockfile; it never rewrites package versions. It then typechecks,
builds, validates the two registry UI Toolkit packages/public imports and
required metadata, and runs the bundled Toolkit structure validator for
Toolkit apps. Those apps must use a
device-width viewport and a full-viewport `#root` without hardcoded device
dimensions. Explicit custom-UI opt-outs retain their generated mount contract.

Browser QA serves the production build and checks both a 600×600 device window
and a larger desktop window. A Toolkit app must fill either viewport edge to
edge without scaling from a fixed device constant. It fails on console/page errors, document overflow, clipped or
unnamed focus targets, broken directional movement or Enter, focus a D-pad press
cannot recover after Enter, images
without alt text, a grossly slow local load, JavaScript that alone exhausts the
300 KB first-load budget, 15 or more initial requests, heap ≥128 MB, or
animation-frame sampling below the 30 Hz panel target. It writes
normal and additive-display screenshots under `.wearables-test/`. The gate
launches Chromium with spatial navigation, as the glasses run it, so arrow keys
reach plain focusable controls without key handlers.

The gate also runs the shared glasses checks (`scripts/webapp-checks.generated.js`) and reports
every result under `sharedChecks` in its summary. When Enter on the first button changes the screen
(the UI Toolkit's page transition key, else the `data-screen` value of the screen root, else the
URL and the page's main title), it presses Back as the glasses do, with `history.back()` only when
the app has an entry to go back to, and reports `back-navigation`.
A failing shared rule adds its id to `sharedChecks.failed`. The gate fails on the shared rules
listed in `sharedChecks.enforced`: app meta tags, horizontal and body-level vertical overflow,
the D-pad focus targets, and the D-pad arrow and Enter checks. The other rules (Back, viewport,
raster favicon, text size and contrast, audio level and sensors after user
interaction) add a warning instead; fix them in application source anyway.
The gate's own, stricter viewport check still fails. One gap: a screen change that replaces the
current history entry passes `back-navigation` with a note, because the gate cannot tell a sibling
screen (eg. a tab) from a deeper one unless a UI Toolkit `SubNavigationPager` marks the siblings.
Use replace only between sibling screens; a deeper screen opened with replace leaves Back on the
glasses with no entry to return to, and the gate does not catch it.

These fast-host checks catch regressions; they do not emulate the device link
or CPU and cannot prove startup performance. Before release, use
`ai-glasses-webapp-optimize-performance` against a production build with a
content oracle, cold and warm runs, n ≥ 10, interleaved A/B, and a null control.

Treat every failure as blocking and fix application source—not the validator or
toolkit package. Feature scenarios remain required: sensor apps test granted,
denied, unsupported, demo, Pause/Stop, and cleanup; games test deterministic D-pad
play, Back (`popstate`) focus restoration, game-over, and persisted scores; network apps
test slow, empty, offline, aborted, error, stale, and recovery states.

On restricted hosts the gate tries sandboxed Chromium and Firefox. Prefer an
approved Chromium DevTools endpoint through `WEARABLES_CDP_ENDPOINT` when local
browsers cannot launch. Only after reviewing and trusting the application code
may a developer explicitly set `WEARABLES_ALLOW_UNSANDBOXED_BROWSER=1` to use
the Chromium single-process no-sandbox fallback. Browser transport never
relaxes assertions. `--static-only` is diagnostic and never counts as a full
browser/convergence pass.
