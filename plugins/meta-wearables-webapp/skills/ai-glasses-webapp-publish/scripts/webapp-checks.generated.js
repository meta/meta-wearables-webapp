/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @generated from the Meta Ray-Ban Display web app checks. Do not edit.
 * check-webapp.mjs installs it in the page before the app loads and reads
 * window.__wearablesWebappChecks.run().
 * Inputs (sha256 of each file):
 *   470ba8398c8c152d public/entry.ts
 *   936443c3dda12be3 scripts/build-public-checks.mjs
 *   a03d9b39032e0875 src/page/audioProbe.ts
 *   666a25d94973bf30 src/page/audioProbeMain.js
 *   6fd15fa6800ee8a2 src/page/orientationProbe.ts
 *   237824ecad9ad120 src/page/orientationProbeMain.js
 *   1ad37a96c6baaf72 src/page/qaChecks.ts
 *   b845ed7a4f23059b src/page/types.ts
 * Body sha256 (everything after this comment): 2cc3e6262d81c1dd
 */
"use strict";
(() => {
  // src/page/audioProbeMain.js
  (() => {
    const marker = "__mdcsAudioProbeInstalled";
    if (window[marker]) return;
    window[marker] = true;
    const MAX_TRACKED = 512;
    const gainNodes = [];
    const patched = /* @__PURE__ */ new Set();
    function patchCtor(ctor) {
      const proto = ctor?.prototype;
      if (!proto || typeof proto.createGain !== "function" || patched.has(proto)) return;
      const original = proto.createGain;
      proto.createGain = function() {
        const node = original.call(this);
        if (gainNodes.length >= MAX_TRACKED) gainNodes.shift();
        gainNodes.push(node);
        return node;
      };
      patched.add(proto);
    }
    patchCtor(window.BaseAudioContext);
    patchCtor(window.AudioContext);
    patchCtor(window.webkitAudioContext);
    patchCtor(window.OfflineAudioContext);
    patchCtor(window.webkitOfflineAudioContext);
    document.addEventListener("mdcs-audio-probe-request", () => {
      const values = gainNodes.map((node) => node.gain.value).filter((value) => Number.isFinite(value));
      document.dispatchEvent(
        new CustomEvent("mdcs-audio-probe-response", {
          detail: JSON.stringify(values)
        })
      );
    });
  })();

  // src/page/orientationProbeMain.js
  (() => {
    const marker = "__mdcsOrientationProbeInstalled";
    if (window[marker]) return;
    window[marker] = true;
    const eventRegistrations = [];
    const permissionRequests = [];
    const trackedEvents = /* @__PURE__ */ new Set([
      "deviceorientation",
      "deviceorientationabsolute",
      "devicemotion"
    ]);
    let hadUserInteraction = false;
    function publish() {
      document.documentElement?.setAttribute(
        "data-mdcs-orientation-probe",
        JSON.stringify({ eventRegistrations, permissionRequests })
      );
    }
    const originalAddEventListener = EventTarget.prototype.addEventListener;
    const markUserInteraction = (event) => {
      if (!event.isTrusted) return;
      const fromSimulator = event.composedPath().some((node) => node instanceof Element && node.id === "mdcs-ui-host");
      if (!fromSimulator) hadUserInteraction = true;
    };
    originalAddEventListener.call(
      window,
      "pointerdown",
      markUserInteraction,
      { capture: true, passive: true }
    );
    originalAddEventListener.call(window, "keydown", markUserInteraction, {
      capture: true
    });
    EventTarget.prototype.addEventListener = function(type, listener, options) {
      if (trackedEvents.has(type) && !eventRegistrations.some((registration) => registration.event === type)) {
        eventRegistrations.push({
          event: type,
          beforeUserInteraction: !hadUserInteraction
        });
        publish();
      }
      return originalAddEventListener.call(this, type, listener, options);
    };
    function patchPermissionRequest(ctor, api) {
      if (!ctor || typeof ctor.requestPermission !== "function") return;
      const original = ctor.requestPermission;
      try {
        ctor.requestPermission = function(...args) {
          permissionRequests.push({
            api,
            duringPageLoad: document.readyState === "loading",
            userActivated: navigator.userActivation?.isActive === true
          });
          publish();
          return original.apply(this, args);
        };
      } catch {
      }
    }
    patchPermissionRequest(window.DeviceOrientationEvent, "DeviceOrientationEvent");
    patchPermissionRequest(window.DeviceMotionEvent, "DeviceMotionEvent");
    publish();
    document.addEventListener("mdcs-orientation-probe-request", () => {
      document.dispatchEvent(
        new CustomEvent("mdcs-orientation-probe-response", {
          detail: JSON.stringify({
            eventRegistrations,
            permissionRequests
          })
        })
      );
    });
  })();

  // src/page/types.ts
  var MIN_FONT_PX = 14;
  var RECOMMENDED_BODY_FONT_PX = 18;
  var CONTRAST_MIN_NORMAL = 4.5;
  var CONTRAST_MIN_LARGE = 3;
  var LARGE_TEXT_MIN_PX = 24;
  var LARGE_TEXT_BOLD_MIN_PX = 18.66;
  var HIGH_MEDIA_VOLUME = 0.9;
  var HIGH_GAIN_THRESHOLD = 1.5;
  var FOCUS_TARGETS = 'button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

  // src/page/audioProbe.ts
  function getObservedGainValues() {
    let values = [];
    const onResponse = (event) => {
      try {
        const parsed = JSON.parse(event.detail);
        if (Array.isArray(parsed)) {
          values = parsed.filter(
            (value) => typeof value === "number" && Number.isFinite(value)
          );
        }
      } catch {
      }
    };
    document.addEventListener("mdcs-audio-probe-response", onResponse, { once: true });
    document.dispatchEvent(new Event("mdcs-audio-probe-request"));
    document.removeEventListener("mdcs-audio-probe-response", onResponse);
    return values;
  }

  // src/page/orientationProbe.ts
  function getOrientationProbeSnapshot() {
    let snapshot = {
      eventRegistrations: [],
      permissionRequests: []
    };
    const serialized = document.documentElement.getAttribute(
      "data-mdcs-orientation-probe"
    );
    if (serialized) {
      try {
        const parsed = JSON.parse(serialized);
        if (isSnapshot(parsed)) return parsed;
      } catch {
      }
    }
    const onResponse = (event) => {
      try {
        const parsed = JSON.parse(event.detail);
        if (isSnapshot(parsed)) snapshot = parsed;
      } catch {
      }
    };
    document.addEventListener("mdcs-orientation-probe-response", onResponse, {
      once: true
    });
    document.dispatchEvent(new Event("mdcs-orientation-probe-request"));
    document.removeEventListener("mdcs-orientation-probe-response", onResponse);
    return snapshot;
  }
  function isSnapshot(value) {
    if (!value || typeof value !== "object") return false;
    const candidate = value;
    return Array.isArray(candidate.eventRegistrations) && candidate.eventRegistrations.every(
      (registration) => registration !== null && typeof registration === "object" && typeof registration.event === "string" && typeof registration.beforeUserInteraction === "boolean"
    ) && Array.isArray(candidate.permissionRequests) && candidate.permissionRequests.every(
      (request) => request !== null && typeof request === "object" && typeof request.api === "string" && typeof request.duringPageLoad === "boolean" && typeof request.userActivated === "boolean"
    );
  }

  // src/page/qaChecks.ts
  function runQAChecks({ focusFrame = "body-if-fixed" } = {}) {
    const results = [];
    const app = document.body;
    const vp = document.querySelector('meta[name="viewport"]');
    const vpContent = vp?.getAttribute("content") ?? "";
    const vpFixed600 = /width\s*=\s*600(?!\d)/i.test(vpContent) && /height\s*=\s*600(?!\d)/i.test(vpContent);
    const vpDeviceWidth = /(?<![\w-])width\s*=\s*device-width(?![\w-])/i.test(vpContent) && /(?<![\w-])initial-scale\s*=\s*1(?:\.0+)?(?![\w.])/i.test(vpContent);
    results.push({
      id: "viewport-600",
      blocking: true,
      label: "Viewport meta is 600\xD7600 or device-width",
      pass: vpFixed600 || vpDeviceWidth,
      detail: vp ? vpContent : "no viewport meta tag",
      fixGuidance: "Add or update the document head to include exactly one viewport meta tag whose content declares either width=device-width and initial-scale=1 (the form Meta's UI Toolkit requires) or width=600 and height=600. Remove conflicting viewport tags, and confirm the rendered app fills the 600\xD7600 display without relying on the desktop browser viewport."
    });
    const icons = Array.from(
      document.querySelectorAll(
        'link[rel~="icon"], link[rel="shortcut icon"]'
      )
    );
    const hasIcon = icons.length > 0;
    const iconProblem = icons.map((l) => ({ href: l.getAttribute("href") ?? "", problem: faviconProblem(l) })).find((icon) => icon.problem != null);
    results.push({
      id: "favicon-raster",
      blocking: true,
      label: "Favicon present and not SVG",
      pass: hasIcon && !iconProblem,
      detail: !hasIcon ? "no <link rel=icon>" : iconProblem?.problem === PLACEHOLDER_FAVICON ? PLACEHOLDER_FAVICON : iconProblem ? `${iconProblem.problem}: ${shortHref(iconProblem.href) || "(empty)"}` : icons.map((l) => shortHref(l.getAttribute("href") ?? "")).join(", "),
      fixGuidance: iconProblem?.problem === PLACEHOLDER_FAVICON ? `Replace the data:, placeholder in <link rel="icon"> with a PNG icon: add a square PNG (eg. icon.png) to the files the app serves and set the link's href to its path. The data:, href only stops the browser requesting /favicon.ico; it is not an icon. Remove SVG favicon declarations, including SVG data URLs.` : 'Provide a raster PNG or ICO favicon and reference it with <link rel="icon"> in the document head. Remove SVG favicon declarations, including SVG data URLs, and ensure the referenced raster asset is included in the deployed build.'
    });
    const focusables = app ? app.querySelectorAll(
      'a,button,input,select,textarea,[tabindex]:not([tabindex="-1"])'
    ) : [];
    const hasInlineKeyHandler = app ? !!app.querySelector("[onkeydown],[onkeyup],[onkeypress]") : false;
    results.push({
      id: "dpad-focusable",
      blocking: true,
      label: "D-pad input support",
      pass: focusables.length > 0 || hasInlineKeyHandler,
      detail: hasInlineKeyHandler ? "inline key handler attribute found" : `${focusables.length} focusable elements found`,
      fixGuidance: "Make the primary controls keyboard-focusable with semantic elements such as <button> or <a>, or an appropriate tabindex. Implement ArrowUp, ArrowDown, ArrowLeft, and ArrowRight navigation plus Enter activation, keep focus visibly synchronized with the selected control, and avoid mouse-only interaction paths."
    });
    checkFocusTargets(app, results, focusFrame);
    const descMeta = document.querySelector('meta[name="description"]');
    const descContent = descMeta?.getAttribute("content")?.trim() ?? "";
    const hasDesc = descContent.length > 0;
    const mrbdMeta = document.querySelector(
      'meta[name="mrbd-web-app-capable"]'
    );
    const hasMrbd = mrbdMeta?.getAttribute("content")?.toLowerCase() === "yes";
    const missing = [];
    if (!hasDesc) missing.push("description");
    if (!hasMrbd) missing.push("mrbd-web-app-capable");
    results.push({
      id: "app-meta-tags",
      blocking: true,
      label: "App meta tags (description & mrbd-web-app-capable)",
      pass: hasDesc && hasMrbd,
      detail: missing.length === 0 ? "both tags present" : `${missing.join(" and ")} meta tag${missing.length > 1 ? "s are" : " is"} missing`,
      fixGuidance: 'Add a non-empty <meta name="description" content="..."> and <meta name="mrbd-web-app-capable" content="yes"> to the document head. Ensure the tags are emitted in the initial HTML and are not duplicated with conflicting values.'
    });
    results.push({
      id: "no-horizontal-overflow",
      blocking: true,
      label: "No horizontal overflow at 600\xD7600",
      ...measureHorizontalOverflow(app),
      fixGuidance: "Find the element that widens the page past the 600px display (the detail lists elements that extend past the edge without an ancestor clipping them) and make its sizing responsive. Account for padding, borders, gaps, transforms, and fixed/min-width values; prefer box-sizing: border-box and bounded fluid widths. Do not hide the defect with document-level overflow clipping unless the overflowing content is intentionally off-screen."
    });
    checkTypography(app, results);
    checkAudio(results);
    checkOrientationPermissions(results);
    checkBackNav(results);
    return results;
  }
  var hasName = (el) => [el.getAttribute("aria-label"), el.getAttribute("title"), el.textContent, el.getAttribute("placeholder"), el.getAttribute("value")].some(
    (source) => !!source?.trim()
  );
  var listed = (els) => `${els.slice(0, 5).map(describeElement).join(", ")}${els.length > 5 ? `, +${els.length - 5} more` : ""}`;
  var targets = (n) => `${n} visible focus target${n === 1 ? "" : "s"}`;
  function checkFocusTargets(app, results, frameMode = "body-if-fixed") {
    const visible = Array.from(document.querySelectorAll(FOCUS_TARGETS)).filter((el) => {
      const style = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && r.width > 0 && r.height > 0 && !el.closest("[inert]");
    });
    results.push({
      id: "focus-target-visible",
      blocking: false,
      label: "D-pad focus target visible",
      pass: visible.length > 0,
      detail: visible.length ? targets(visible.length) : "no visible focus target",
      fixGuidance: 'Render at least one enabled, visible control the D-pad can focus on every screen: a <button>, an <a href>, a form field, or an element with tabindex="0". Hidden, zero-size and disabled controls do not count.'
    });
    const unnamed = visible.filter((el) => !hasName(el));
    results.push({
      id: "focus-target-named",
      blocking: false,
      label: "D-pad focus targets have accessible names",
      pass: unnamed.length === 0,
      detail: unnamed.length ? `${targets(unnamed.length)} ${unnamed.length === 1 ? "has" : "have"} no accessible name: ${listed(unnamed)}` : "every visible focus target has an accessible name",
      fixGuidance: "Give every focusable control a name a screen reader can announce: visible text, or aria-label (or title) on an icon-only control."
    });
    const bodyIsFrame = frameMode !== "viewport" && !!app && getComputedStyle(app).position === "fixed";
    const frame = bodyIsFrame ? app.getBoundingClientRect() : null;
    const left = frame?.left ?? 0;
    const top = frame?.top ?? 0;
    const right = left + (bodyIsFrame ? app.offsetWidth : window.innerWidth);
    const bottom = top + (bodyIsFrame ? app.offsetHeight : window.innerHeight);
    const clipped = visible.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.left < left - 1 || r.top < top - 1 || r.right > right + 1 || r.bottom > bottom + 1;
    });
    results.push({
      id: "focus-target-in-view",
      blocking: false,
      label: "D-pad focus targets inside the viewport",
      pass: clipped.length === 0,
      detail: clipped.length ? `${targets(clipped.length)} ${clipped.length === 1 ? "is" : "are"} clipped by the 600\xD7600 viewport: ${listed(clipped)}` : "every visible focus target is inside the 600\xD7600 viewport",
      fixGuidance: "Keep every focusable control fully inside the 600\xD7600 display: lay it out within the viewport, or scroll it into view inside a scroll container when it receives focus, rather than leaving it partly off-screen."
    });
  }
  function measureHorizontalOverflow(app) {
    if (!app) return { pass: true, detail: "no <body> to measure" };
    const bodyIsFrame = getComputedStyle(app).position === "fixed";
    const frameWidth = bodyIsFrame ? app.offsetWidth : window.innerWidth;
    const scrollWidth = Math.max(bodyIsFrame ? 0 : document.documentElement.scrollWidth, app.scrollWidth);
    const suspects = unclippedOverflow(app, (bodyIsFrame ? app.getBoundingClientRect().left : 0) + frameWidth);
    const listed2 = suspects.length ? `: ${suspects.slice(0, 5).map(describeElement).join(", ")}${suspects.length > 5 ? `, +${suspects.length - 5} more` : ""}` : "";
    if (scrollWidth - frameWidth > 1) {
      return {
        pass: false,
        detail: `page scrolls sideways: content is ${scrollWidth}px wide in a ${frameWidth}px viewport${suspects.length ? `; past the edge${listed2}` : ""}`
      };
    }
    return {
      pass: true,
      warning: suspects.length > 0,
      detail: suspects.length ? `no sideways scroll, but ${suspects.length} element${suspects.length === 1 ? "" : "s"} extend${suspects.length === 1 ? "s" : ""} past the ${frameWidth}px edge unclipped${listed2}` : `no sideways scroll at ${frameWidth}px width`
    };
  }
  var CLIPPING_OVERFLOW = /* @__PURE__ */ new Set(["hidden", "clip", "scroll", "auto"]);
  function unclippedOverflow(app, rightEdge) {
    const clipsX = /* @__PURE__ */ new Map();
    const clips = (el) => {
      let v = clipsX.get(el);
      if (v === void 0) {
        v = CLIPPING_OVERFLOW.has(getComputedStyle(el).overflowX);
        clipsX.set(el, v);
      }
      return v;
    };
    const found = [];
    for (const el of app.querySelectorAll("*")) {
      let right = el.getBoundingClientRect().right;
      if (right <= rightEdge + 1) continue;
      for (let a = el.parentElement; a && a !== app && right > rightEdge + 1; a = a.parentElement) {
        if (clips(a)) right = Math.min(right, a.getBoundingClientRect().right);
      }
      if (right > rightEdge + 1) found.push(el);
    }
    return found;
  }
  function describeElement(el) {
    const tag = el.tagName.toLowerCase();
    if (el.id) return `${tag}#${el.id}`;
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/)[0] : "";
    return cls ? `${tag}.${cls}` : tag;
  }
  var PLACEHOLDER_FAVICON = "placeholder favicon data:, (a stand-in that templates such as the UI Toolkit app shell ship): add a PNG icon";
  function faviconProblem(link) {
    const href = (link.getAttribute("href") ?? "").trim();
    if (!href) return "empty favicon href";
    if (/^data:,$/i.test(href)) return PLACEHOLDER_FAVICON;
    if ((link.getAttribute("type") ?? "").toLowerCase().includes("svg")) return "SVG favicon detected";
    if (/^data:/i.test(href)) {
      const comma = href.indexOf(",");
      const mediaType = (comma < 0 ? href.slice(5) : href.slice(5, comma)).split(";")[0].trim().toLowerCase();
      if (mediaType === "image/svg+xml") return "SVG favicon detected";
      if (!mediaType.startsWith("image/")) return "data: URL favicon is not an image";
      if (comma < 0 || !href.slice(comma + 1).trim()) return "data: URL favicon has no image data";
      return null;
    }
    let path = href.split(/[?#]/)[0];
    try {
      path = new URL(href, document.baseURI).pathname;
    } catch {
    }
    return path.toLowerCase().endsWith(".svg") ? "SVG favicon detected" : null;
  }
  function shortHref(href) {
    return href.length > 80 ? `${href.slice(0, 77)}...` : href;
  }
  function checkOrientationPermissions(results) {
    const snapshot = getOrientationProbeSnapshot();
    const unsafeRequests = snapshot.permissionRequests.filter(
      (request) => request.duringPageLoad || !request.userActivated
    );
    const earlyListeners = snapshot.eventRegistrations.filter(
      (registration) => registration.beforeUserInteraction
    );
    const pass = unsafeRequests.length === 0 && earlyListeners.length === 0;
    let detail;
    if (!pass) {
      const problems = unsafeRequests.map(
        (request) => request.duringPageLoad ? `${request.api}.requestPermission() called during page load` : `${request.api}.requestPermission() called without active user interaction`
      );
      problems.push(
        ...earlyListeners.map(
          (registration) => `${registration.event} listener registered before user interaction`
        )
      );
      detail = problems.join("; ");
    } else if (snapshot.eventRegistrations.length > 0) {
      const requestCount = snapshot.permissionRequests.length;
      const events = snapshot.eventRegistrations.map(
        (registration) => registration.event
      );
      detail = `${events.join(", ")} used after user interaction; ${requestCount === 0 ? "no permission request observed" : `${requestCount} permission request${requestCount === 1 ? "" : "s"} made from user interaction`}`;
    } else {
      detail = "no device orientation or motion event usage detected";
    }
    results.push({
      id: "sensors-after-interaction",
      blocking: true,
      label: "Sensors enabled after user interaction",
      pass,
      detail,
      fixGuidance: "Do not register deviceorientation, deviceorientationabsolute, or devicemotion listeners or call DeviceOrientationEvent.requestPermission() or DeviceMotionEvent.requestPermission() during module initialization, component mount, or page load. Move permission requests into the direct click or activation handler for a clearly labeled enable-motion control. Register sensor listeners only after permission resolves to granted, handle denial without retry loops, and keep the app usable when permission is unavailable."
    });
  }
  var SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
  var MAX_HIGHLIGHTS = 300;
  var PAGE_BG = { r: 0, g: 0, b: 0, a: 1 };
  function checkTypography(app, results) {
    if (!app) return;
    let smallestFont = Infinity;
    let belowFloorCount = 0;
    let belowRecCount = 0;
    let belowFloorSample = "";
    let belowRecSmallest = Infinity;
    let belowRecSample = "";
    const criticalFontTargets = [];
    const borderlineFontTargets = [];
    let worstContrast = Infinity;
    let lowContrastCount = 0;
    let contrastSample = "";
    let contrastChecked = 0;
    const contrastTargets = [];
    for (const el of app.querySelectorAll("*")) {
      if (SKIP_TAGS.has(el.tagName)) continue;
      if (!directText(el)) continue;
      if (!isVisible(el)) continue;
      const style = getComputedStyle(el);
      const fontPx = parseFloat(style.fontSize);
      if (!Number.isNaN(fontPx)) {
        if (fontPx < MIN_FONT_PX) {
          belowFloorCount++;
          if (fontPx < smallestFont) {
            smallestFont = fontPx;
            belowFloorSample = el.tagName.toLowerCase();
          }
          if (criticalFontTargets.length < MAX_HIGHLIGHTS) {
            criticalFontTargets.push({
              el,
              kind: "font-critical",
              badge: formatFontPx(fontPx)
            });
          }
        } else if (fontPx < RECOMMENDED_BODY_FONT_PX) {
          belowRecCount++;
          if (fontPx < belowRecSmallest) {
            belowRecSmallest = fontPx;
            belowRecSample = el.tagName.toLowerCase();
          }
          if (borderlineFontTargets.length < MAX_HIGHLIGHTS) {
            borderlineFontTargets.push({
              el,
              kind: "font-borderline",
              badge: formatFontPx(fontPx)
            });
          }
        }
      }
      const fg = parseColor(style.color);
      if (fg && fg.a > 0) {
        const bg = effectiveBackground(el);
        const composited = fg.a < 1 ? blend(fg, bg) : fg;
        const ratio = contrastRatio(composited, bg);
        const weight = parseInt(style.fontWeight, 10) || 400;
        const isLarge = fontPx >= LARGE_TEXT_MIN_PX || fontPx >= LARGE_TEXT_BOLD_MIN_PX && weight >= 700;
        const threshold = isLarge ? CONTRAST_MIN_LARGE : CONTRAST_MIN_NORMAL;
        contrastChecked++;
        if (ratio < worstContrast) {
          worstContrast = ratio;
          contrastSample = el.tagName.toLowerCase();
        }
        if (ratio < threshold) {
          lowContrastCount++;
          if (contrastTargets.length < MAX_HIGHLIGHTS) {
            contrastTargets.push({
              el,
              kind: "contrast",
              badge: `${ratio.toFixed(1)}:1`
            });
          }
        }
      }
    }
    results.push({
      id: "text-size-min",
      blocking: true,
      label: `Text size \u2265 ${MIN_FONT_PX}px minimum`,
      pass: belowFloorCount === 0,
      detail: belowFloorCount > 0 ? `${belowFloorCount} element${belowFloorCount > 1 ? "s" : ""} below ${MIN_FONT_PX}px (smallest ${Math.round(smallestFont)}px on <${belowFloorSample}>)` : `all visible text \u2265 ${MIN_FONT_PX}px`,
      highlights: criticalFontTargets,
      fixGuidance: `Raise every highlighted text element to at least ${MIN_FONT_PX}px, preferably ${RECOMMENDED_BODY_FONT_PX}px or larger. Fix the shared typography token, inherited rule, or responsive style responsible for repeated failures instead of patching each node individually. Keep labels from clipping or overlapping after the size increase.`
    });
    results.push({
      id: "text-size-recommended",
      blocking: false,
      label: `Text size \u2265 ${RECOMMENDED_BODY_FONT_PX}px recommended`,
      pass: true,
      warning: belowRecCount > 0,
      detail: belowRecCount > 0 ? `${belowRecCount} element${belowRecCount > 1 ? "s are" : " is"} ${MIN_FONT_PX}\u2013${RECOMMENDED_BODY_FONT_PX - 1}px (smallest ${Math.round(belowRecSmallest)}px on <${belowRecSample}>)` : `all visible text \u2265 ${RECOMMENDED_BODY_FONT_PX}px`,
      highlights: borderlineFontTargets,
      fixGuidance: `Raise every highlighted borderline text element from ${MIN_FONT_PX}\u2013${RECOMMENDED_BODY_FONT_PX - 1}px to at least ${RECOMMENDED_BODY_FONT_PX}px. Prefer updating shared typography tokens or inherited rules, and verify the larger text does not clip, overlap, or force controls outside their containers.`
    });
    results.push({
      id: "text-contrast",
      blocking: true,
      label: `Text contrast \u2265 ${CONTRAST_MIN_NORMAL}:1 (WCAG AA)`,
      pass: lowContrastCount === 0,
      detail: contrastChecked === 0 ? "no visible text found" : lowContrastCount > 0 ? `${lowContrastCount} element${lowContrastCount > 1 ? "s" : ""} below AA (lowest ${worstContrast.toFixed(1)}:1 on <${contrastSample}>); additive display \u2014 approximate` : `all text meets AA (lowest ${worstContrast.toFixed(1)}:1); additive display \u2014 approximate`,
      highlights: contrastTargets,
      fixGuidance: `Adjust foreground color, background color, opacity, or overlays so normal text reaches at least ${CONTRAST_MIN_NORMAL}:1 and large text reaches at least ${CONTRAST_MIN_LARGE}:1. Fix shared color tokens when multiple elements fail, evaluate the final computed colors rather than source hex values, and avoid relying on text shadows alone for contrast.`
    });
  }
  function formatFontPx(fontPx) {
    return `${Number.isInteger(fontPx) ? fontPx : fontPx.toFixed(1)}px`;
  }
  function directText(el) {
    let text = "";
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) text += node.textContent ?? "";
    }
    return text.trim();
  }
  function isVisible(el) {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") {
      return false;
    }
    if (parseFloat(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }
  function parseColor(str) {
    const s = str.trim();
    if (!s || s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    const m = s.match(/rgba?\(([^)]+)\)/i);
    if (!m) return null;
    const parts = m[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const r = parseFloat(parts[0]);
    const g = parseFloat(parts[1]);
    const b = parseFloat(parts[2]);
    const a = parts.length >= 4 ? parseFloat(parts[3]) : 1;
    if ([r, g, b].some((n) => Number.isNaN(n))) return null;
    return { r, g, b, a: Number.isNaN(a) ? 1 : a };
  }
  function effectiveBackground(el) {
    const layers = [];
    let node = el;
    while (node) {
      const bg = parseColor(getComputedStyle(node).backgroundColor);
      if (bg && bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 1) break;
      }
      node = node.parentElement;
    }
    let base = PAGE_BG;
    for (let i = layers.length - 1; i >= 0; i--) {
      base = blend(layers[i], base);
    }
    return base;
  }
  function blend(fg, bg) {
    const a = fg.a;
    return {
      r: fg.r * a + bg.r * (1 - a),
      g: fg.g * a + bg.g * (1 - a),
      b: fg.b * a + bg.b * (1 - a),
      a: 1
    };
  }
  function relativeLuminance({ r, g, b }) {
    const channel = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }
  function contrastRatio(a, b) {
    const l1 = relativeLuminance(a);
    const l2 = relativeLuminance(b);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }
  function checkAudio(results) {
    const media = Array.from(
      document.body.querySelectorAll("audio, video")
    );
    const gains = getObservedGainValues();
    const autoplayLoud = media.filter((m) => m.autoplay && !m.muted);
    const playingLoud = media.filter(
      (m) => !m.paused && !m.ended && !m.muted && m.volume >= HIGH_MEDIA_VOLUME
    );
    const highGain = gains.filter((g) => g > HIGH_GAIN_THRESHOLD);
    const problems = [];
    if (autoplayLoud.length > 0) {
      problems.push(`${autoplayLoud.length} autoplay-with-sound`);
    }
    if (playingLoud.length > 0) {
      problems.push(`${playingLoud.length} playing at high volume`);
    }
    if (highGain.length > 0) {
      problems.push(
        `gain up to ${Math.max(...highGain).toFixed(1)}\xD7 (> ${HIGH_GAIN_THRESHOLD}\xD7)`
      );
    }
    const gainCount = gains.length;
    const pass = problems.length === 0;
    results.push({
      id: "audio-volume",
      blocking: true,
      label: "Audio volume/gain not excessive",
      pass,
      detail: pass ? media.length === 0 && gainCount === 0 ? "no audio/video or Web Audio detected" : `${media.length} media element${media.length === 1 ? "" : "s"}, ${gainCount} gain node${gainCount === 1 ? "" : "s"} \u2014 within limits` : problems.join("; "),
      fixGuidance: `Remove autoplay with sound and start audio only after user activation. Lower HTMLMediaElement volume below ${HIGH_MEDIA_VOLUME} and keep Web Audio GainNode values at or below ${HIGH_GAIN_THRESHOLD}x; inspect master, per-track, crossfade, and positional-audio gain stages because cascaded gains multiply. Ramp changes to avoid clipping and preserve mute and stop behavior.`
    });
  }
  function checkBackNav(results) {
    const nav = window.navigation;
    const entries = nav?.entries?.() ?? [];
    const appHistoryEntries = entries.filter((entry) => {
      if (!entry.url) return false;
      try {
        return new URL(entry.url).origin === window.location.origin;
      } catch {
        return false;
      }
    });
    const usesHistory = appHistoryEntries.length > 1;
    results.push({
      id: "navigation-history",
      blocking: true,
      label: "Uses standard navigation history",
      pass: usesHistory,
      detail: usesHistory ? `${appHistoryEntries.length} same-origin browser history entries found` : "navigate to another app screen, then rerun QA; no same-origin browser history entry was added",
      fixGuidance: "Replace screen changes implemented only with local state, display toggles, or custom back buttons with standard browser navigation. Give each navigable screen a URL and push a same-origin history entry using the app router, the Navigation API, or history.pushState(). Handle browser Back/popstate to restore the previous screen, and do not push entries for transient focus or selection changes."
    });
  }

  // public/entry.ts
  function run() {
    return runQAChecks().map((result) => ({
      id: result.id,
      label: result.label,
      blocking: result.blocking,
      pass: result.pass,
      warning: !!result.warning,
      detail: result.detail,
      fixGuidance: result.fixGuidance ?? null,
      highlightCount: result.highlights?.length ?? 0
    }));
  }
  window.__wearablesWebappChecks = {
    contract: 1,
    run
  };
})();
