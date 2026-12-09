"use client";

/**
 * Shared client-side user activity / idle tracker.
 * Prevents background polling from keeping serverless functions & Neon DB awake
 * when a user leaves a browser tab visible while away from their device.
 */

let lastInteractionAt = Date.now();
let listenersAttached = false;
const activityCallbacks = new Set<(inactivityGapMs: number) => void>();

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  "pointerdown",
  "keydown",
  "touchstart",
  "scroll",
  "mousemove",
];

function handleUserActivity() {
  const now = Date.now();
  const gap = now - lastInteractionAt;
  // Throttle updates so mousemove/scroll cost effectively zero CPU
  if (gap < 10_000) return;
  lastInteractionAt = now;
  for (const cb of activityCallbacks) {
    cb(gap);
  }
}

function ensureListenersAttached() {
  if (listenersAttached || typeof window === "undefined") return;
  listenersAttached = true;
  lastInteractionAt = Date.now();
  for (const evt of ACTIVITY_EVENTS) {
    window.addEventListener(evt, handleUserActivity, { passive: true });
  }
}

export function isUserIdle(idleThresholdMs: number): boolean {
  if (typeof window === "undefined") return false;
  ensureListenersAttached();
  return Date.now() - lastInteractionAt >= idleThresholdMs;
}

/**
 * Subscribes to "user woke up after being idle" or "tab became visible again".
 * Uses `minCooldownMs` so quick tab switches never burst API requests.
 */
export function subscribeUserResume(options: {
  idleThresholdMs: number;
  minCooldownMs?: number;
  onResume: () => void;
}): () => void {
  if (typeof window === "undefined") return () => {};
  ensureListenersAttached();

  const { idleThresholdMs, minCooldownMs = 20_000, onResume } = options;
  let lastResumeAt = Date.now();

  const maybeResume = () => {
    const now = Date.now();
    if (document.visibilityState !== "visible") return;
    if (now - lastResumeAt < minCooldownMs) return;
    lastResumeAt = now;
    onResume();
  };

  const onActivity = (gapMs: number) => {
    if (gapMs >= idleThresholdMs) {
      maybeResume();
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      lastInteractionAt = Date.now();
      maybeResume();
    }
  };

  activityCallbacks.add(onActivity);
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    activityCallbacks.delete(onActivity);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
