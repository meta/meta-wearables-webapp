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
 *   da0d85074c5ead68 public/entry.ts
 *   936443c3dda12be3 scripts/build-public-checks.mjs
 *   a03d9b39032e0875 src/page/audioProbe.ts
 *   666a25d94973bf30 src/page/audioProbeMain.js
 *   10d615200def6c15 src/page/backNavigation.ts
 *   9726667c7d07e906 src/page/dpadInteraction.ts
 *   6fd15fa6800ee8a2 src/page/orientationProbe.ts
 *   237824ecad9ad120 src/page/orientationProbeMain.js
 *   6af0d12907fc73a6 src/page/qaChecks.ts
 *   52915c6c2a717531 src/page/screenState.ts
 *   41fb2c68671f30b3 src/page/types.ts
 * Body sha256 (everything after this comment): e8f01252a186bb6a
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

  // src/page/screenState.ts
  var LABEL_MAX = 80;
  var OVERLAY_STATE_KEY = "__uitTransientBackEntry";
  var SUB_NAVIGATION_PAGER = "[data-current-page][data-page-count]:not([data-orientation])";
  var OVERLAY_SUBTREE = '[data-app-floating-portal-root], [role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open], [role="tooltip"]';
  var LEAVING = /* @__PURE__ */ new Set(["preparingExit", "exiting"]);
  var INACTIVE_PAGE = "[data-page-transition-key][inert], [data-page-index][inert]";
  function shown(el, win = window) {
    if (el.closest(INACTIVE_PAGE)) return false;
    if (win.getComputedStyle(el).visibility === "hidden") return false;
    for (let node = el; node; node = node.parentElement) {
      const style = win.getComputedStyle(node);
      if (style.display === "none" || parseFloat(style.opacity) === 0) return false;
    }
    return true;
  }
  function lastShown(elements, win) {
    for (let i = elements.length - 1; i >= 0; i--) if (shown(elements[i], win)) return elements[i];
    return void 0;
  }
  function readTransition(doc, win) {
    const keys = [];
    let settling = false;
    for (const viewport of Array.from(doc.querySelectorAll("[data-page-transition-active]"))) {
      if (!shown(viewport, win)) continue;
      const pages = Array.from(viewport.children).filter((child) => child.hasAttribute("data-page-transition-key"));
      const phase = (page) => page.getAttribute("data-page-transition-phase") ?? "idle";
      if (viewport.getAttribute("data-page-transition-active") === "true" || pages.some((page) => phase(page) !== "idle")) {
        settling = true;
      }
      let leaving = false;
      for (let outer = viewport.parentElement?.closest("[data-page-transition-phase]"); outer; outer = outer.parentElement?.closest("[data-page-transition-phase]")) {
        if (LEAVING.has(phase(outer))) leaving = true;
      }
      if (leaving) continue;
      const key = pages.filter((page) => !LEAVING.has(phase(page))).at(-1)?.getAttribute("data-page-transition-key");
      if (key) keys.push(key);
    }
    const escape = (key) => key.replace(/%/g, "%25").replace(/\//g, "%2F").replace(/\?/g, "%3F");
    return { key: keys.length ? keys.map(escape).join("/") : null, settling };
  }
  var cap = (text) => text.length > LABEL_MAX ? text.slice(0, LABEL_MAX) : text;
  function inPlainPagerPage(el) {
    for (let page = el.closest("[data-page-index]"); page; page = page.parentElement?.closest("[data-page-index]") ?? null) {
      const root = page.parentElement?.closest("[data-current-page][data-page-count][data-orientation]");
      if (root && !root.parentElement?.closest("[data-current-page][data-page-count]")?.matches(SUB_NAVIGATION_PAGER)) return true;
    }
    return false;
  }
  function readLabel(doc, win) {
    const candidates = (root, selector) => Array.from(root.querySelectorAll(selector)).filter((el) => !inPlainPagerPage(el) && !el.closest(OVERLAY_SUBTREE));
    const main = lastShown(candidates(doc, 'main, [role="main"]'), win);
    const named = main?.getAttribute("aria-label")?.trim();
    if (named) return cap(named);
    const heading = lastShown(candidates(main ?? doc, 'h1, [role="heading"][aria-level="1"]'), win);
    const text = heading?.textContent?.replace(/\s+/g, " ").trim();
    return text ? cap(text) : null;
  }
  function readOverlay(win) {
    const state2 = win.history.state;
    return state2 != null && typeof state2 === "object" && OVERLAY_STATE_KEY in state2;
  }
  function hiddenWithin(el, root) {
    for (let node = el; node && node !== root; node = node.parentElement) {
      if (node.getAttribute("aria-hidden") === "true" || node.hasAttribute("inert")) return true;
    }
    return false;
  }
  function readPager(doc, win) {
    const roots = Array.from(doc.querySelectorAll(SUB_NAVIGATION_PAGER)).filter((el) => shown(el, win) && !hiddenWithin(el, null));
    const pages = roots.flatMap((root) => {
      const page = Array.from(root.querySelectorAll("[data-page-index]")).find((el) => !hiddenWithin(el, root))?.getAttribute("data-page-index");
      return page != null ? [`${escapeLabel(root.getAttribute("aria-label") ?? "")}#${page}`] : [];
    });
    return pages.length ? pages.join("/") : null;
  }
  var escapeLabel = (label) => label.replace(/[\\/]/g, (c) => `\\${c}`);
  function parsePagers(pager) {
    const parts = [];
    let part = "";
    for (let i = 0; i < pager.length; i++) {
      if (pager[i] === "\\" && i + 1 < pager.length) part += pager[++i];
      else if (pager[i] === "/") {
        parts.push(part);
        part = "";
      } else part += pager[i];
    }
    parts.push(part);
    return parts.map((p) => ({ label: p.slice(0, p.lastIndexOf("#")), page: p.slice(p.lastIndexOf("#") + 1) }));
  }
  function movedAt(a, b) {
    const at = a.findIndex((p, i) => i >= b.length || p.label !== b[i].label || p.page !== b[i].page);
    return at !== -1 && at < b.length && a[at].label === b[at].label ? at : -1;
  }
  function siblingPage(before, after) {
    return movedAt(parsePagers(before), parsePagers(after)) !== -1;
  }
  function movedPagerLabel(before, after) {
    if (before === null || after === null) return null;
    const a = parsePagers(before);
    const at = movedAt(a, parsePagers(after));
    return at === -1 ? null : a[at].label;
  }
  function readScreenState(win = window) {
    const doc = win.document;
    const transition = readTransition(doc, win);
    const sliding = Array.from(doc.querySelectorAll('[data-transitioning="true"]')).some((el) => {
      const owner = el.parentElement?.closest("[data-current-page][data-page-count]");
      return !!owner && owner.matches(SUB_NAVIGATION_PAGER) && shown(owner, win);
    });
    const settling = transition.settling || sliding;
    const overlay = readOverlay(win);
    const pager = readPager(doc, win);
    if (transition.key) return { key: `transition:${transition.key}${win.location.search}`, source: "transition", settling, overlay, pager };
    const screen = lastShown(doc.querySelectorAll("[data-screen]"), win)?.getAttribute("data-screen");
    if (screen) return { key: `screen:${screen}`, source: "screen", settling, overlay, pager };
    const label = readLabel(doc, win);
    const href = win.location.href;
    return { key: `url:${href}${label ? `|${label}` : ""}`, source: "url", settling, overlay, pager, href };
  }
  function screenChange(before, after) {
    const explicit = before.source !== "url" || after.source !== "url";
    if (explicit && before.key !== after.key) return "screen";
    const sameUrl = before.source !== "url" || before.href === after.href;
    if (before.pager !== null && after.pager !== null && sameUrl && siblingPage(before.pager, after.pager)) return "sibling";
    return before.key === after.key ? null : "screen";
  }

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

  // src/page/backNavigation.ts
  function screenChangeType(first, second) {
    if (first.sameOriginBack === null || second.sameOriginBack === null) return null;
    if (second.sameOriginBack > first.sameOriginBack) return "push";
    if (second.sameOriginBack < first.sameOriginBack) return "traverse";
    if (first.entryId == null || second.entryId == null) return null;
    return first.entryId !== second.entryId ? "replace" : "none";
  }
  var origin = (url) => {
    try {
      return new URL(url).origin;
    } catch {
      return null;
    }
  };
  var FIX = "Give each deeper screen a URL and push a same-origin history entry when the app moves to it (the app router, the Navigation API or history.pushState()), and restore the previous screen on popstate. Between sibling screens at the same level (eg. tabs), replace the current entry instead (history.replaceState()): the glasses keep at most 5 history entries per app. On the glasses, Back calls history.back() only when navigation.canGoBack; with no entry to go back to, it opens the system menu.";
  var REPLACE_NOTE = "use replace only between sibling screens at the same level";
  var GLASSES_HISTORY_ENTRIES = 5;
  var DEPTH_FIX = "Keep each path Back can retrace at most 5 screens deep, and move between sibling screens at the same level (eg. tabs) with history.replaceState(). On the glasses, a history.pushState() with 5 entries already listed replaces the current entry instead, so Back from the next screen skips one.";
  var FOCUS_FIX = "When the app restores the previous screen on popstate, restore focus too: move it to the control that opened the screen Back left, or to the screen's first focusable control, and keep that element visible. The D-pad moves from wherever focus is, so focus left on <body> or on a hidden element strands it.";
  var labelWords = (label) => label.replace(/(?:^\p{M}+|[^\p{L}\p{M}]\p{M}*)+/gu, " ").trim();
  function otherScreenAfterBack(before, after) {
    if (screenChange(before, after) !== "screen") return false;
    if (before.source !== "url" || after.source !== "url" || before.href == null || before.href !== after.href) return true;
    const label = (state2) => state2.key.slice(`url:${state2.href}|`.length);
    const [a, b] = [labelWords(label(before)), labelWords(label(after))];
    return a || b ? a !== b : true;
  }
  function checkBackNavigation({ first, second, afterBack, sibling = false, pagers }) {
    const result2 = (pass, detail, advisory = false, fix = FIX) => ({
      id: "back-navigation",
      blocking: false,
      label: "Back returns to the previous screen",
      pass,
      ...advisory ? { warning: true } : {},
      detail,
      ...pass ? {} : { fixGuidance: fix }
    });
    const unjudged = (detail) => ({ ...result2(true, detail), unjudged: true });
    if (origin(first.url) !== origin(second.url)) {
      return result2(false, "moving to the new screen left the app for another origin, so Back on the glasses would not return to the previous screen");
    }
    const type = screenChangeType(first, second);
    if (type === null) {
      const counted = first.sameOriginBack !== null && second.sameOriginBack !== null;
      return unjudged(
        counted ? "cannot judge: the browser reported no Navigation API entry ids, so a replaceState() between the screens could not be told from a DOM swap" : "cannot judge: the Navigation API was missing or listed no current entry, so the history entries around the screen change could not be read"
      );
    }
    const poppedOne = type === "traverse" && (first.sameOriginBack ?? 0) - (second.sameOriginBack ?? 0) === 1;
    if (sibling) {
      const label = pagers ? movedPagerLabel(pagers.before, pagers.after) : null;
      const which = label ? `the pager "${label}"` : "a pager";
      if (type === "traverse" && !poppedOne) {
        return result2(false, `moving to another page of ${which} went back more than one history entry, so Back from it would not return to the previous screen`);
      }
      const how = type === "none" ? "no history call" : type === "traverse" ? "back one history entry" : `a ${type}`;
      return result2(true, `moving to another page of ${which} is a move between sibling screens at the same level, which Back need not undo (${how})`, true);
    }
    const leftApp = afterBack === null || origin(afterBack.url) !== origin(second.url);
    if (type === "traverse") {
      if ((second.sameOriginBack ?? 0) > 0 && leftApp) return result2(false, "Back from the second screen left the app");
      return unjudged("not judged: the screen change went back in history (eg. an in-app back button), so Back from it is the app's earlier history");
    }
    if (type === "none") {
      const where = (first.sameOriginBack ?? 0) > 0 ? "would go to an older screen and skip the previous screen" : "would open the system menu";
      return result2(false, `moving to the new screen made no history call (a DOM swap only), so it added no same-origin history entry and Back on the glasses ${where}`);
    }
    if (type === "replace") {
      if ((second.sameOriginBack ?? 0) > 0 && leftApp) return result2(false, "Back from the second screen left the app");
      return result2(true, `moving to the new screen replaced the current history entry: ${REPLACE_NOTE}`, true);
    }
    if (leftApp) {
      return result2(false, "Back from the second screen left the app");
    }
    const settled = (state2) => !!state2 && !state2.settling;
    if (settled(first.screen) && settled(afterBack.screen) && otherScreenAfterBack(first.screen, afterBack.screen)) {
      return result2(false, `Back went back in history and stayed in the app (${afterBack.url}), but the app still shows another screen than the one before the change, so it does not restore the previous screen on popstate`);
    }
    const focus = afterBack.focus;
    if (focus && !(focus.onElement && focus.visible)) {
      const where = !focus.onElement ? "on <body>, so the D-pad has nothing selected" : `on ${focus.element}, which is hidden`;
      return result2(false, `Back returned to the app (${afterBack.url}) but left focus ${where}`, false, FOCUS_FIX);
    }
    const stayed = `Back stayed in the app (${afterBack.url})${focus ? ` with focus on ${focus.element}` : "; focus after Back was not read"}`;
    const behind = second.sameOriginBack ?? 0;
    if (behind > GLASSES_HISTORY_ENTRIES - 1) {
      return {
        ...result2(
          true,
          `moving to the new screen pushed a history entry with ${behind} same-origin entries behind it, and ${stayed}. On the glasses, a history.pushState() with ${GLASSES_HISTORY_ENTRIES} entries already listed replaces the current entry with the new one instead, so Back from the new screen skips the previous one`,
          true
        ),
        fixGuidance: DEPTH_FIX
      };
    }
    return result2(true, `moving to the new screen added a history entry, and ${stayed}`);
  }
  var FOCUS_LANDINGS = '[contenteditable]:not([contenteditable="false"]),iframe,summary,area[href],video[controls],audio[controls]';
  function imageForArea(area) {
    const map = area.closest("map");
    const names = [map?.getAttribute("name"), map?.id].filter((name) => !!name);
    const root = area.getRootNode();
    return Array.from(root.querySelectorAll("img[usemap]")).find((img) => names.some((name) => img.getAttribute("usemap") === `#${name}`));
  }
  function shownThroughHosts(el, win) {
    for (let node = el; ; ) {
      if (!shown(node, win)) return false;
      const root = node.getRootNode();
      if (!("host" in root) || !root.host) return true;
      node = root.host;
    }
  }
  function readFocus(win) {
    const doc = win.document;
    if (!doc) return void 0;
    let el = doc.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    if (!el || el === doc.body || el === doc.documentElement) {
      return { onElement: false, visible: false, focusable: false, element: null };
    }
    const tag = el.tagName.toLowerCase();
    const seen = tag === "area" && imageForArea(el) || el;
    const box = seen.getBoundingClientRect();
    const boxless = win.getComputedStyle(seen).display === "contents";
    const meets = (r) => box.right > r.left && box.bottom > r.top && box.left < r.right && box.top < r.bottom;
    const body = doc.body;
    const inView = box.width > 0 && box.height > 0 && (meets({ left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight }) || !!body && win.getComputedStyle(body).position === "fixed" && meets(body.getBoundingClientRect()));
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/)[0] : "";
    return {
      onElement: true,
      visible: shownThroughHosts(seen, win) && (boxless || inView),
      // A focused custom element stands for focus inside its shadow root, which a closed root hides from the page.
      focusable: el.matches(FOCUS_TARGETS) || el.matches(FOCUS_LANDINGS) || el.hasAttribute("tabindex") || tag.includes("-"),
      element: el.id ? `${tag}#${el.id}` : cls ? `${tag}.${cls}` : tag
    };
  }
  function readNavigationSnapshot(win = window) {
    const focus = readFocus(win);
    const screen = win.document ? readScreenState(win) : void 0;
    return { ...readEntries(win), ...focus ? { focus } : {}, ...screen ? { screen } : {} };
  }
  function readEntries(win) {
    const url = win.location.href;
    const nav = win.navigation;
    if (typeof nav?.entries !== "function") return { url, sameOriginBack: null, entryId: null };
    const entries = nav.entries();
    if (!nav.currentEntry || entries.length === 0) return { url, sameOriginBack: null, entryId: null };
    const current = nav.currentEntry.index;
    const here = origin(url);
    let sameOriginBack = 0;
    for (let i = current - 1; i >= 0; i--) {
      const entry = entries[i];
      if (!entry || entry.url !== null && origin(entry.url) !== here) break;
      sameOriginBack++;
    }
    return { url, sameOriginBack, entryId: nav.currentEntry.id ?? null };
  }

  // src/page/dpadInteraction.ts
  var BUTTONS = 'button:not([disabled]),[role="button"][tabindex]:not([aria-disabled="true"])';
  var STATE = "__webappChecksDpadExercise";
  var state = (win) => {
    const holder = win;
    return holder[STATE] ?? (holder[STATE] = { button: null, activations: 0, abort: null, armed: false });
  };
  function shownWithBox(el, win) {
    const style = win.getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" && box.width > 0 && box.height > 0 && !el.closest("[inert]");
  }
  var focusOn = (el) => el?.focus?.();
  function piercingQueryAll(doc, selector) {
    const found = [];
    const visit = (el) => {
      if (el.matches(selector)) found.push(el);
      for (const child of Array.from(el.children)) visit(child);
      for (const child of Array.from(el.shadowRoot?.children ?? [])) visit(child);
    };
    if (doc.documentElement) visit(doc.documentElement);
    return found;
  }
  var firstButton = (win) => piercingQueryAll(win.document, BUTTONS).find((el) => shownWithBox(el, win)) ?? null;
  function startFocusExercise(win = window) {
    const doc = win.document;
    const targets2 = Array.from(doc.querySelectorAll(FOCUS_TARGETS)).filter((el) => shownWithBox(el, win));
    const button = firstButton(win);
    const s = state(win);
    s.abort?.abort();
    Object.assign(s, { button, activations: 0, abort: null, armed: false });
    focusOn(button ?? targets2[0]);
    return { targetCount: targets2.length, button: button !== null };
  }
  function focusMarker(win = window) {
    const el = win.document.activeElement;
    return el ? `${el.tagName}:${el.id}:${el.getAttribute("aria-label")}:${el.textContent}` : "";
  }
  function armEnterCount(win = window) {
    const s = state(win);
    s.abort?.abort();
    s.armed = false;
    const target = firstButton(win);
    s.button = target;
    if (!target) return false;
    focusOn(target);
    s.activations = 0;
    s.armed = true;
    s.abort = new AbortController();
    win.document.addEventListener(
      "click",
      (event) => {
        if (event.composedPath().includes(target)) s.activations += 1;
      },
      { capture: true, signal: s.abort.signal }
    );
    return true;
  }
  function readEnterCount(win = window) {
    const s = state(win);
    s.abort?.abort();
    s.abort = null;
    return s.armed ? s.activations : null;
  }
  var result = (id, label, pass, detail, fixGuidance) => ({
    id,
    blocking: false,
    label,
    pass,
    detail,
    ...pass ? {} : { fixGuidance }
  });
  function checkArrowFocus({ targetCount, moved, lost = false }) {
    const pass = !lost && (targetCount <= 1 || moved);
    const verdict = result(
      "dpad-arrows-move-focus",
      "Arrow keys move focus",
      pass,
      lost ? "an arrow key navigated the page away, so the exercise could not check focus movement" : targetCount <= 1 ? `${targetCount} visible focus target${targetCount === 1 ? "" : "s"}, so there is nowhere to move` : moved ? `focus moved between the ${targetCount} visible targets` : "Arrow keys did not move focus between visible targets",
      "Move focus between the focusable controls on ArrowUp, ArrowDown, ArrowLeft and ArrowRight (or let the browser do it with a focus-navigation library), and do not swallow the arrow keys without moving focus."
    );
    return !lost && targetCount <= 1 ? { ...verdict, unjudged: true } : verdict;
  }
  function checkEnterActivation({ activations, lost = false }) {
    const pass = !lost && activations === 1;
    return result(
      "dpad-enter-activates-once",
      "Enter activates the focused button once",
      pass,
      lost ? "the Enter activation count was lost: the page navigated away when Enter was pressed" : activations === null ? "No visible button is available for the Enter activation check" : pass ? "Enter activated the selected button once" : `Enter activated the selected button ${activations} times; expected exactly once`,
      lost ? "Enter on the focused button loaded another document, so its clicks could not be counted (the public gate fails this too). Show the next screen in the same document and add a history entry with history.pushState() instead of loading a new page." : activations === null ? 'Give the screen a visible, enabled <button> (or a role="button" element with a tabindex) for its main action, so the D-pad has a control to activate with Enter.' : 'Make Enter on the focused control activate it exactly once: a native <button> does this on its own, so do not also handle keydown Enter on it. On a role="button" element, handle keydown Enter by calling its click() once and put the action in its click handler: this check, like the public gate, counts click events.'
    );
  }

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
  function runQAChecks({ frame = "body-if-fixed", focusFrame = frame } = {}) {
    const results = [];
    const app = document.body;
    const vp = document.querySelector('meta[name="viewport"]');
    const vpContent = vp?.getAttribute("content") ?? "";
    const vpFixed600 = /width\s*=\s*600(?!\d)/i.test(vpContent) && /height\s*=\s*600(?!\d)/i.test(vpContent);
    const vpDeviceWidth = /(?<![\w-])width\s*=\s*device-width(?![\w-])/i.test(vpContent) && /(?<![\w-])initial-scale\s*=\s*1(?:\.0+)?(?![\w.])/i.test(vpContent);
    const vpFixedOnly = vpFixed600 && !vpDeviceWidth;
    results.push({
      id: "viewport-600",
      blocking: true,
      label: "Viewport meta uses width=device-width",
      pass: vpFixed600 || vpDeviceWidth,
      ...vpFixedOnly ? { warning: true } : {},
      detail: !vp ? "no viewport meta tag" : vpFixedOnly ? `${vpContent}: prefer width=device-width, initial-scale=1, as the public docs require` : vpContent,
      fixGuidance: "Add or update the document head to include exactly one viewport meta tag whose content declares width=device-width and initial-scale=1 (the form Meta's UI Toolkit and the public docs require). Remove conflicting viewport tags, and confirm the rendered app fills the glasses display at its real size without relying on the desktop browser viewport."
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
      ...measureHorizontalOverflow(app, frame),
      fixGuidance: "Find the element that widens the page past the 600px display (the detail lists elements that extend past the edge without an ancestor clipping them) and make its sizing responsive. Account for padding, borders, gaps, transforms, and fixed/min-width values; prefer box-sizing: border-box and bounded fluid widths. Do not hide the defect with document-level overflow clipping unless the overflowing content is intentionally off-screen."
    });
    checkTypography(app, results);
    checkAudio(results);
    checkOrientationPermissions(results);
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
  function measureHorizontalOverflow(app, frame = "body-if-fixed") {
    if (!app) return { pass: true, detail: "no <body> to measure" };
    const bodyIsFrame = frame !== "viewport" && getComputedStyle(app).position === "fixed";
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

  // public/entry.ts
  function plain(result2) {
    return {
      id: result2.id,
      label: result2.label,
      blocking: result2.blocking,
      pass: result2.pass,
      warning: !!result2.warning,
      detail: result2.detail,
      fixGuidance: result2.fixGuidance ?? null,
      highlightCount: result2.highlights?.length ?? 0
    };
  }
  window.__wearablesWebappChecks = {
    contract: 1,
    // The gate measures the browser viewport, as its own checks always have: a fixed body there is the app's layout.
    run: () => runQAChecks({ frame: "viewport" }).map(plain),
    snapshot: () => ({ navigation: readNavigationSnapshot(), screen: readScreenState() }),
    screenChange: (before, after) => screenChange(before, after),
    judgeBack: (observation) => plain(checkBackNavigation(observation)),
    dpad: {
      start: () => startFocusExercise(),
      marker: () => focusMarker(),
      armEnter: () => armEnterCount(),
      readEnter: () => readEnterCount(),
      checkArrows: (observed) => plain(checkArrowFocus(observed)),
      checkEnter: (observed) => plain(checkEnterActivation(observed))
    }
  };
})();
