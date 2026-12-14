---
name: ai-glasses-webapp-device
description: "Add Meta Ray-Ban Display glasses-specific sensors and input behavior: motion, orientation, compass, step detection, geolocation, camera and microphone capture (getUserMedia), neural-band activation/drag, D-pad game controls, or handwriting/voice text composition."
argument-hint: "[sensors|camera|microphone|gestures|game-controls|text-input]"
---

# Add glasses device capabilities

Use standard browser APIs. This skill covers only behavior that differs on the
glasses; use `ai-glasses-webapp-build` for the screen and UI toolkit shell.

## Sensors and location

- Request motion/orientation/location from an explicit Start or Enable action.
  Await `DeviceMotionEvent.requestPermission()` and
  `DeviceOrientationEvent.requestPermission()` where present.
- Use `devicemotion` for acceleration/rotation,
  `deviceorientation`/`deviceorientationabsolute` for heading/tilt, and
  `navigator.geolocation.watchPosition()` for position and speed.
- Treat nullable, denied, revoked, stale, inaccurate, and unsupported readings
  as ordinary states. Never present demo values as live data.
- Keep stable listener functions and watch IDs. Stop them exactly once on
  Pause/Stop, visibility loss, route exit, and unmount. A resumable session
  preserves accumulated metrics and elapsed time while releasing resources.
- Process raw motion only when required and throttle React/UI commits to
  10–30 Hz. Step counting should filter acceleration magnitude and reject
  implausibly rapid peaks. Label steps as estimated.
- Use reported geolocation speed when accurate. Otherwise derive distance/speed
  only from accurate timestamped positions.
- Provide deterministic injection for tests and, when useful, a clearly labeled
  desktop Demo action that never requests device permission.

## Camera and microphone

Use standard `navigator.mediaDevices.getUserMedia()`; no SDK is needed. The
glasses need software v131 or later, and capture works only in these cases.
Everywhere else, the app must stay usable without it.

- **Development and testing:** the wearer's Meta account is connected to a
  developer account with identity or business verification in the Wearables
  Developer Center, and Developer Mode is on in the Meta AI app (**Settings** >
  **App Info**, tap the **App version** number five times, then **Enable**).
  Verified Developer Mode is for testing on your own glasses. It doesn't give
  capture to a production release or to other people who add the app.
- **Production release:** only if the Wearables Developer Center lists the
  camera or microphone as eligible for production for your project, you choose
  it in **Configuration**, and the version is approved. A capability offered
  only as experimental is for testing.
- **Not available:** an app added by URL, by QR code or with **Add a
  shortcut** in the Meta AI app, while verified Developer Mode is off. It gets
  no access, and no prompt appears.

Request capture only from the app's top-level page on its own HTTPS host; a
cross-origin iframe doesn't get access. Start it from an explicit wearer action
such as **Start camera**, after saying what is captured and why. Never request
on page load, and never prompt again automatically after a denial. The wearer
decides in a system prompt, and an earlier choice can apply without a new
prompt.

`getUserMedia` exists even where capture isn't available, so feature detection
is not enough. Treat every rejection as an ordinary state and keep the rest of
the app usable:

| Rejection | Meaning | Do |
|---|---|---|
| `NotFoundError` | Capture isn't available to this page; no prompt appeared | Continue without it. When testing, check the glasses software, the connected account, Developer Mode, and how the app was opened |
| `NotAllowedError` | Access wasn't granted | Explain, and offer a retry from the action. After an earlier denial, the wearer can check **Permissions** in the app menu when it's available |
| `NotReadableError` | The input couldn't be opened | Offer a retry after the wearer ends another capture or call |
| `OverconstrainedError` | A required constraint can't be met | Retry with less restrictive constraints |

- **Camera:** `{video: true}` gives upright portrait video, 480×640 at 30 fps.
  720×1280 and 15 fps are also supported. Ask for them with `ideal`
  constraints (`exact` only when the feature can't work otherwise), and size
  the UI from the track's `getSettings()`, never from assumed numbers. Preview
  in a muted `playsinline` `<video>`. For a still, draw a frame to a `<canvas>`
  and call `toBlob()`. Before recording, check `MediaRecorder.isTypeSupported()`.
- **Microphone:** `{audio: true}` gives mono audio processed for the wearer's
  voice, with echo cancellation and noise suppression. Don't rely on raw
  ambient audio, even if you ask to turn that processing off, and don't assume
  it leaves out people nearby. If the feature needs only text, use a text field
  (see Text composition) instead of recording.
- **Lifetime:** capture only while its screen is visible and in use. Stop every
  track and clear the preview's `srcObject` when the wearer stops, leaves the
  screen or route, the page is hidden (`visibilitychange`, `pagehide`), and on
  unmount. A request still pending at that point must stop its stream when it
  resolves. A track can also end on its own, for example when access is
  revoked: on `ended`, return to idle and wait for a new wearer action. If
  Developer Mode turns off or verification lapses, apps added by URL stay on
  the glasses but can no longer capture.
- **Privacy:** show clearly while capture is on, with one obvious action to stop
  it. Request only the input the feature needs. Tell the wearer whether media
  leaves the glasses or is kept, and design for people nearby who could be
  captured. Follow the
  [Acceptable Use Policy](https://wearables.developer.meta.com/acceptable-use-policy/).
  When you submit a version that uses capture, explain why it's needed, when
  capture starts and stops, where the data is processed, and what you keep and
  for how long.
- **Tests:** inject a `getUserMedia` stand-in (the `createCapture` parameter
  below) and cover granted, each rejection above, a track that ends, hiding the
  page while live, and leaving while the prompt is pending. Never present fake
  frames or audio as live capture; label a desktop Demo clearly. Check the
  prompt, media quality, and interruptions on the glasses.

One capture at a time, framework-neutral (for example `src/capture.ts`):

```ts
export type CaptureStatus =
  | 'idle'
  | 'requesting'
  | 'live'
  | 'unavailable' // NotFoundError: not available to this page, no prompt shown
  | 'denied' // NotAllowedError: access not granted
  | 'busy' // NotReadableError: another capture or a call holds the input
  | 'failed';

const FAILURE: Partial<Record<string, CaptureStatus>> = {
  NotFoundError: 'unavailable',
  NotAllowedError: 'denied',
  NotReadableError: 'busy',
};

export function createCapture(
  onChange: (status: CaptureStatus, stream: MediaStream | null) => void,
  // Tests inject a stand-in that resolves or rejects on cue.
  getUserMedia = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices),
) {
  let stream: MediaStream | null = null;
  let pending = false;
  let request = 0;
  const release = (s: MediaStream) => s.getTracks().forEach((t) => t.stop());

  function stop(status: CaptureStatus = 'idle') {
    request++; // a request still pending releases its own stream when it settles
    pending = false;
    if (stream) release(stream);
    stream = null;
    onChange(status, null);
  }

  async function start(kind: 'camera' | 'microphone') {
    if (stream || pending || document.hidden) return;
    if (!getUserMedia) return stop('unavailable');
    const id = ++request;
    pending = true;
    onChange('requesting', null);
    try {
      const next = await getUserMedia(kind === 'camera' ? {video: true} : {audio: true});
      if (id !== request) return release(next);
      pending = false;
      if (document.hidden) {
        release(next);
        return stop();
      }
      stream = next;
      for (const track of next.getTracks()) {
        track.addEventListener('ended', () => stream === next && stop());
      }
      onChange('live', next);
    } catch (error) {
      if (id === request) stop(FAILURE[error instanceof Error ? error.name : ''] ?? 'failed');
    }
  }

  // Leaving stops live or pending capture but keeps a failure state on screen.
  const leave = () => (stream || pending) && stop();
  const onVisibility = () => document.hidden && leave();
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', leave);
  return {
    start,
    stop,
    dispose() {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
      stop();
    },
  };
}
```

In React, create it in an effect and dispose it on unmount. Call `start` only
from a Toolkit `Button`'s `onClick`, and show `status` as ordinary text:

```tsx
import {useEffect, useRef, useState} from 'react';
import {createCapture, type CaptureStatus} from './capture';

export function useCapture() {
  const [status, setStatus] = useState<CaptureStatus>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const capture = useRef<ReturnType<typeof createCapture> | null>(null);
  useEffect(() => {
    const c = createCapture((nextStatus, nextStream) => {
      setStatus(nextStatus);
      setStream(nextStream);
    });
    capture.current = c;
    return () => c.dispose();
  }, []);
  return {
    status,
    stream,
    start: (kind: 'camera' | 'microphone') => capture.current?.start(kind),
    stop: () => capture.current?.stop(),
  };
}

export function Preview({stream}: {stream: MediaStream | null}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  return <video ref={video} autoPlay muted playsInline aria-label="Camera preview" />;
}
```

Details: [Camera and microphone](https://wearables.developer.meta.com/docs/develop/webapps/build/camera-and-mic/)
and [Developer account verification](https://wearables.developer.meta.com/docs/develop/verification/).

## D-pad, pinch, and continuous gestures

Pinch and Enter already map to `onClick` on a focused toolkit `Button`. Supply
one `onClick` handler only. Do not add `onActivate` handlers that synthesize a
second click or time-based click debouncing; both create stale or ignored state
transitions. Pinch is not a positioned pointer event.

For continuous drag only, put `touch-action: none` on `body` in the initial
stylesheet, use Pointer Events with pointer capture and client-coordinate
deltas, and cancel on pointer cancellation, hide, route exit, and unmount.
Pointer Lock is unsupported. Do not enable `touch-action: none` for apps that do
not use continuous drag.

For games, focus the canvas only after Play. While playing, arrow keys control
the game and prevent page navigation. Back pauses/exits: push a history entry
on Play, and on `popstate` pause, stop the loop and restore focus to the
initiating toolkit action. Escape can do the same as a desktop shortcut only; it
never arrives from the glasses. Keep score/status available as
ordinary accessible text. Commit an accepted direction to the observable game
state immediately; deterministic/test modes may freeze board advancement, so a
direction snapshot must not depend on a later animation tick.

## Text composition

Standard text-like `<input>` and `<textarea>` controls open the glasses
handwriting/voice composer after wearer focus and activation. No proprietary
SDK call is needed. Read committed text from `input` or `change`; programmatic
focus does not open the composer. Use clear labels and keep essential flows
usable when composition is unavailable. Do not build a custom keyboard.

Run `ai-glasses-webapp-test` with granted, denied, unsupported, active, paused,
hidden-page, cleanup, and deterministic demo scenarios that apply. Capture apps
also need the unavailable, busy, ended-track, and pending-prompt scenarios
above.
