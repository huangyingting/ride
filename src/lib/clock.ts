// Shared animation heartbeat that runs only while elements are visible and the tab is active.

export function isReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion:reduce)").matches;
}

export function isTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer:coarse)").matches;
}

interface FrameEntry {
  el: Element;
  fn: (t: number, dt: number) => void;
  fps: number;
  still: number;
  t: number;
  acc: number;
  see: boolean;
}

const listeners = new Set<FrameEntry>();
let lastTime = 0;
let rafId = 0;
let slowFactor = 1;
let avgMs = 16;
let sampleCount = 0;
let observer: IntersectionObserver | null = null;
let visibilityBound = false;

function runOnce(entry: FrameEntry): void {
  try {
    entry.fn(entry.still, 0);
  } catch (err) {
    console.error(err);
  }
}

function getObserver(): IntersectionObserver {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        const calm = isReducedMotion();
        for (const e of entries) {
          for (const item of listeners) {
            if (item.el === e.target) {
              item.see = e.isIntersecting;
              if (item.see && calm) runOnce(item);
            }
          }
        }
        wake();
      },
      { rootMargin: "80px" }
    );
  }
  return observer;
}

function beat(now: number): void {
  rafId = 0;
  if (document.hidden) return;
  const raw = lastTime ? now - lastTime : 16;
  const dt = Math.min(raw, 50) / 1000;
  lastTime = now;

  if (raw < 200) {
    avgMs += (raw - avgMs) * 0.04;
    if (++sampleCount > 90) {
      if (avgMs > 24 && slowFactor < 4) {
        slowFactor *= 1.5;
        sampleCount = 0;
      } else if (avgMs < 17.6 && slowFactor > 1) {
        slowFactor = Math.max(1, slowFactor / 1.25);
        sampleCount = -200;
      }
    }
  }

  let anyVisible = false;
  for (const item of listeners) {
    if (!item.see) continue;
    anyVisible = true;
    item.acc += dt;
    const gap = item.fps ? slowFactor / item.fps : 0;
    if (item.acc < gap - 0.004) continue;
    const stepDt = item.acc;
    item.acc = 0;
    item.t += stepDt;
    try {
      item.fn(item.t, stepDt);
    } catch (err) {
      console.error(err);
      listeners.delete(item);
    }
  }

  if (anyVisible) wake();
  else lastTime = 0;
}

function wake(): void {
  if (typeof window === "undefined") return;
  if (!visibilityBound) {
    visibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      lastTime = 0;
      wake();
    });
  }
  if (!rafId && !document.hidden && !isReducedMotion()) {
    rafId = requestAnimationFrame(beat);
  }
}

export function frame(
  el: Element,
  fn: (t: number, dt: number) => void,
  options: { fps?: number; still?: number } = {}
): () => void {
  const entry: FrameEntry = {
    el,
    fn,
    fps: options.fps ?? 0,
    still: options.still ?? 3,
    t: 0,
    acc: 1,
    see: false,
  };
  listeners.add(entry);
  const io = getObserver();
  io.observe(el);
  wake();

  return () => {
    listeners.delete(entry);
    if (![...listeners].some((x) => x.el === el)) {
      io.unobserve(el);
    }
  };
}

interface CanvasWithContext extends HTMLCanvasElement {
  __g2?: CanvasRenderingContext2D | null;
}

export function fitCanvas(
  canvas: HTMLCanvasElement,
  maxDpr = 2
): { g: CanvasRenderingContext2D; w: number; h: number; d: number } | null {
  const d = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const W = Math.round(w * d);
  const H = Math.round(h * d);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const c = canvas as CanvasWithContext;
  const g = c.__g2 ?? (c.__g2 = canvas.getContext("2d"));
  if (!g) return null;
  g.setTransform(d, 0, 0, d, 0, 0);
  return { g, w, h, d };
}

export const ease = {
  out: (x: number): number => 1 - Math.pow(1 - x, 4),
  io: (x: number): number =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  sat: (x: number): number => Math.min(1, Math.max(0, x)),
};
