"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
import { SHOTS } from "@/data/site-data";
import { copyText } from "@/lib/clipboard";
import { fitCanvas, frame } from "@/lib/clock";
import { assetUrl } from "@/lib/paths";
import type { RideData, RideSample, ScreenTab, ViewerInstance } from "@/types/brick";

const LAMP = "#FF6A2E";
const W1 = "#EEF2F6";
const W2 = "#8C98A6";
const W3 = "#3A434F";

const SUBTITLES: readonly string[] = [
  "Recorded in the game",
  "Seen from above",
  "Press one to copy it",
  "Turn it with the mouse",
];

const TAB_LABELS: readonly string[] = ["Ride", "Route", "Colors", "Tower"];

interface TowerGeometry {
  P: [number, number, number][];
  E: [number, number][];
}

const TOWER: TowerGeometry = (() => {
  const P: [number, number, number][] = [];
  const E: [number, number][] = [];
  const add = (x: number, y: number, z: number): number => P.push([x, y, z]) - 1;
  const ring = (y: number, r: number): number[] => {
    const q = (
      [
        [-r, -r],
        [r, -r],
        [r, r],
        [-r, r],
      ] as [number, number][]
    ).map(([x, z]) => add(x, y, z));
    q.forEach((a, i) => E.push([a, q[(i + 1) % 4]]));
    return q;
  };
  const rows = 8;
  let was: number[] | null = null;
  for (let i = 0; i <= rows; i++) {
    const q = ring(i * 0.24, 1.04 - i * 0.012);
    if (was) q.forEach((a, k) => E.push([a, was![k]]));
    was = q;
  }
  const top = rows * 0.24;
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < rows; i++) {
      for (let n = 0; n < 4; n++) {
        const u = -1 + (n + (i % 2 ? 0.5 : 1)) * 0.5;
        if (Math.abs(u) > 0.98 || (s % 2 === 0 && Math.abs(u) < 0.42 && i < 4))
          continue;
        const a = i * 0.24;
        const b = a + 0.24;
        const p = (y: number): number =>
          s === 0
            ? add(u, y, -1.02)
            : s === 1
              ? add(1.02, y, u)
              : s === 2
                ? add(u, y, 1.02)
                : add(-1.02, y, u);
        E.push([p(a), p(b)]);
      }
    }
  }
  for (const z of [-1.03, 1.03]) {
    let p = add(-0.38, 0, z);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (1 - i / 10);
      const n = add(Math.cos(a) * 0.38, 0.56 + Math.sin(a) * 0.36, z);
      E.push([p, n]);
      p = n;
    }
    E.push([p, add(0.38, 0, z)]);
  }
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < 4; i++) {
      const u = -0.84 + i * 0.56;
      const h = 0.28;
      const f = (x: number, y: number): number =>
        s === 0
          ? add(x, y, -1)
          : s === 1
            ? add(1, y, x)
            : s === 2
              ? add(x, y, 1)
              : add(-1, y, x);
      const q = [
        f(u - 0.16, top),
        f(u - 0.16, top + h),
        f(u + 0.16, top + h),
        f(u + 0.16, top),
      ];
      E.push([q[0], q[1]], [q[1], q[2]], [q[2], q[3]]);
    }
  }
  return { P, E };
})();

function rgbToHex(c: [number, number, number]): string {
  return (
    "#" +
    c
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

export interface MachineScreenHandle {
  tick: (
    dt: number,
    viewer: ViewerInstance,
    state: { shotIndex: number; paused: boolean; rate: number }
  ) => void;
}

interface MachineScreenProps {
  ref?: Ref<MachineScreenHandle>;
  viewerRef: React.RefObject<ViewerInstance | null>;
}

export function MachineScreen({ ref, viewerRef }: MachineScreenProps) {
  const [page, setPage] = useState<ScreenTab>(0);
  const [swatches, setSwatches] = useState<string[]>([
    "#20252E",
    "#585C62",
    "#8E8A82",
    "#C8A47E",
    "#EFE6D8",
  ]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pageRef = useRef<ScreenTab>(0);
  const rideRef = useRef<RideData | null>(null);

  const simRef = useRef({
    q: 0,
    v: 0,
    lean: 0,
    s: 0,
    nr: 0,
    log: null as RideSample[] | null,
    ang: 0.7,
    spin: 0.3,
    tilt: 0.32,
    colorTick: 0,
  });

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useImperativeHandle(
    ref,
    () => ({
      tick(dt, viewer, st) {
        const Y = rideRef.current;
        if (!Y || st.shotIndex < 0) return;
        const shot = SHOTS[st.shotIndex];
        const L = Y.log[shot?.film || "ride"];
        if (!L || !L.length) return;
        const sim = simRef.current;
        sim.log = L;
        const vid = viewer.video();
        sim.q = vid
          ? vid.currentTime * 10
          : st.paused
            ? sim.q
            : (sim.q + dt * 10 * st.rate) % L.length;
        sim.nr = Math.min(L.length - 1, Math.floor(sim.q));
        const a = L[sim.nr];
        const b = L[Math.min(L.length - 1, sim.nr + 1)];
        const u = sim.q % 1;
        sim.v = a[0] + (b[0] - a[0]) * u;
        sim.lean = a[1] + (b[1] - a[1]) * u;
        sim.s = a[3] + (b[3] - a[3]) * u;
      },
    }),
    []
  );

  useEffect(() => {
    let active = true;
    fetch(assetUrl("data/ride.json"))
      .then((res) => res.json())
      .then((d: Omit<RideData, "len">) => {
        if (!active) return;
        rideRef.current = { ...d, len: d.y.length * d.step };
      })
      .catch(() => 0);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    const getBigFont = (): string => {
      const style = getComputedStyle(document.documentElement);
      const bigVar = style.getPropertyValue("--font-big").trim();
      const hankenVar = style.getPropertyValue("--font-hanken").trim();
      return `${bigVar || "Big"}, ${hankenVar || "Hanken"}, sans-serif`;
    };
    const getBodyFont = (): string => {
      const style = getComputedStyle(document.documentElement);
      return style.getPropertyValue("--font-hanken").trim() || "Hanken, sans-serif";
    };

    const txt = (
      g: CanvasRenderingContext2D,
      text: string,
      x: number,
      y: number,
      font: string,
      col: string,
      align: CanvasTextAlign = "left"
    ): void => {
      g.font = font;
      g.fillStyle = col;
      g.textAlign = align;
      g.fillText(text, x, y);
    };

    const drawTower = (
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      col: string,
      k = 1
    ): void => {
      g.fillStyle = col;
      g.fillRect(x - 5 * k, y - 11 * k, 10 * k, 13 * k);
      for (const a of [-6, -1.6, 2.8]) {
        g.fillRect(x + a * k, y - 14 * k, 3.2 * k, 3.6 * k);
      }
    };

    const drawBike = (
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      a: number,
      k: number
    ): void => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.scale(k, k);
      g.strokeStyle = W1;
      g.lineWidth = 1.7;
      g.lineCap = "round";
      g.lineJoin = "round";
      for (const u of [-6, 7]) {
        g.beginPath();
        g.arc(u, -4.5, 4.2, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(-6, -4.5);
      g.lineTo(-1, -4.5);
      g.lineTo(4, -11);
      g.lineTo(-3, -11);
      g.lineTo(-1, -4.5);
      g.moveTo(7, -4.5);
      g.lineTo(4, -13);
      g.moveTo(-3, -11);
      g.lineTo(1, -17);
      g.lineTo(5, -12.5);
      g.stroke();
      g.fillStyle = LAMP;
      g.beginPath();
      g.arc(3, -20, 2.7, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };

    const stop = frame(
      cv,
      (t, dt) => {
        const fitted = fitCanvas(cv);
        if (!fitted) return;
        const { g, w, h } = fitted;
        if (!w || !h) return;
        g.clearRect(0, 0, w, h);
        g.textBaseline = "alphabetic";
        const sim = simRef.current;
        const Y = rideRef.current;
        const BIG = getBigFont();
        const BODY = getBodyFont();

        if (pageRef.current === 0) {
          if (!Y || !sim.log) return;
          const m = 14;
          const ph = h * 0.42;
          const top = h - ph;
          const speedText = String(Math.round(sim.v));
          txt(g, speedText, m, h * 0.37, `800 ${Math.min(58, h * 0.36)}px ${BIG}`, W1);
          const nw = g.measureText(speedText).width;
          txt(g, "km/h", m + nw + 6, h * 0.37, `600 13px ${BODY}`, W2);

          const X0 = w * 0.45;
          const X1 = w * 0.72;
          const hi = 84;
          const lo = 36;
          g.beginPath();
          sim.log.forEach((a, i) => {
            const px = X0 + (i / (sim.log!.length - 1)) * (X1 - X0);
            const py = h * 0.37 - ((a[0] - lo) / (hi - lo)) * h * 0.25;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          });
          g.strokeStyle = W3;
          g.lineWidth = 2;
          g.stroke();

          g.beginPath();
          for (let i = 0; i <= sim.nr; i++) {
            const px = X0 + (i / (sim.log.length - 1)) * (X1 - X0);
            const py = h * 0.37 - ((sim.log[i][0] - lo) / (hi - lo)) * h * 0.25;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.strokeStyle = LAMP;
          g.stroke();

          const R = Math.min(h * 0.19, w * 0.1);
          const cx = w - m - R;
          const cy = h * 0.33;
          g.strokeStyle = W3;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(cx, cy, R, Math.PI * 1.08, Math.PI * 1.92);
          g.stroke();
          const ang = (sim.lean * Math.PI) / 180;
          g.strokeStyle = LAMP;
          g.lineWidth = 3;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + Math.sin(ang) * R * 0.92, cy - Math.cos(ang) * R * 0.92);
          g.stroke();
          txt(
            g,
            `${Math.abs(Math.round(sim.lean))}° lean`,
            w - m,
            h * 0.33 + 17,
            `600 12.5px ${BODY}`,
            W2,
            "right"
          );

          const hiY = Y.y[0];
          const loY = Math.min(...Y.y);
          const py = (k: number): number =>
            top + 22 + ((hiY - k) / (hiY - loY)) * (ph - 36);
          const X = (d: number): number => m + (d / Y.len) * (w - m * 2);
          const N = Y.y.length;
          const bw = 9;
          const H = (d: number): number =>
            Y.y[Math.min(N - 1, Math.max(0, Math.round(d / Y.step)))];
          for (let x = m; x < w - m; x += bw) {
            const d = ((x - m) / (w - m * 2)) * Y.len;
            const yVal = py(H(d));
            const on = d < sim.s;
            for (let r = 0; yVal + r * 6 < h; r++) {
              g.fillStyle = on ? (r % 3 ? "#D9531F" : LAMP) : W3;
              g.globalAlpha = Math.max(0.12, 1 - r * 0.2);
              g.fillRect(x + (r % 2 ? 3 : 0), yVal + r * 6, bw - 1.4, 4.8);
            }
          }
          g.globalAlpha = 1;
          for (const o of Y.towers) {
            drawTower(g, X(o.s), py(H(o.s)), o.s < sim.s ? W1 : "#5B6776", 0.8);
          }
          drawBike(g, X(sim.s), py(H(sim.s)) - 1, 0.16, 0.95);
        } else if (pageRef.current === 1) {
          if (!Y) return;
          const x0 = Math.min(...Y.x);
          const x1 = Math.max(...Y.x);
          const z0 = Math.min(...Y.z);
          const z1 = Math.max(...Y.z);
          const k = Math.min((h - 30) / (x1 - x0), (w * 0.5) / (z1 - z0));
          const X = (i: number): number => 20 + (Y.z[i] - z0) * k;
          const Z = (i: number): number => h / 2 + ((x0 + x1) / 2 - Y.x[i]) * k;
          const N = Y.x.length;
          const idx = Math.min(N - 1.01, sim.s / Y.step / 3);
          const a = Math.floor(idx);
          const path = (n: number): void => {
            g.beginPath();
            for (let j = 0; j <= n; j++) {
              if (j === 0) g.moveTo(X(j), Z(j));
              else g.lineTo(X(j), Z(j));
            }
          };
          g.lineJoin = "round";
          for (let r = 1; r < 5; r++) {
            g.save();
            g.globalAlpha = 0.16;
            g.lineWidth = r * 17;
            g.strokeStyle = W2;
            path(N - 1);
            g.stroke();
            g.restore();
          }
          g.lineWidth = 7;
          g.strokeStyle = W3;
          path(N - 1);
          g.stroke();
          g.lineWidth = 3.4;
          g.strokeStyle = LAMP;
          path(a);
          g.stroke();
          for (const o of Y.towers) {
            const j = Math.min(N - 1, Math.round(o.s / Y.step / 3));
            drawTower(g, X(j), Z(j) + 5, W1, 0.8);
          }
          g.fillStyle = LAMP;
          g.globalAlpha = 0.3;
          g.beginPath();
          g.arc(X(a), Z(a), 9 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;
          g.beginPath();
          g.arc(X(a), Z(a), 4.5, 0, Math.PI * 2);
          g.fill();
          const m = w - 14;
          txt(
            g,
            `${Math.round(sim.s)} m`,
            m,
            h * 0.36,
            `800 ${Math.min(38, h * 0.25)}px ${BIG}`,
            W1,
            "right"
          );
          txt(g, "from the start", m, h * 0.36 + 18, `600 12.5px ${BODY}`, W2, "right");
          const drop = Math.round(
            Y.y[0] - Y.y[Math.min(Y.y.length - 1, Math.round(sim.s / Y.step))]
          );
          txt(g, `${drop} m down`, m, h - 16, `600 13px ${BODY}`, LAMP, "right");
        } else if (pageRef.current === 2) {
          const V = viewerRef.current;
          sim.colorTick = (sim.colorTick + 1) % 10;
          if (sim.colorTick !== 1 || !V?.px) return;
          const B = new Map<number, [number, number, number, number]>();
          const b = V.px.b;
          for (let i = 0; i < b.length; i += 4) {
            const a = b[i + 3];
            if (a < 90) continue;
            const c0 = Math.min(255, (b[i] * 255) / a);
            const c1 = Math.min(255, (b[i + 1] * 255) / a);
            const c2 = Math.min(255, (b[i + 2] * 255) / a);
            const key = (c0 >> 5) * 64 + (c1 >> 5) * 8 + (c2 >> 5);
            const o = B.get(key) ?? [0, 0, 0, 0];
            o[0] += c0;
            o[1] += c1;
            o[2] += c2;
            o[3]++;
            B.set(key, o);
          }
          const sat = (o: [number, number, number, number]): number =>
            (Math.max(o[0], o[1], o[2]) - Math.min(o[0], o[1], o[2])) / 255;
          const all = [...B.values()]
            .map(
              (o): [number, number, number, number] => [
                o[0] / o[3],
                o[1] / o[3],
                o[2] / o[3],
                o[3],
              ]
            )
            .sort(
              (a, z) =>
                z[3] * (0.3 + sat(z) * 3) - a[3] * (0.3 + sat(a) * 3)
            );
          const pick: [number, number, number, number][] = [];
          for (const o of all) {
            if (
              pick.length < 5 &&
              pick.every(
                (p) => Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) > 38
              )
            ) {
              pick.push(o);
            }
          }
          pick.sort((a, z) => a[0] + a[1] + a[2] - z[0] - z[1] - z[2]);
          if (pick.length > 0) {
            const nextHex = Array.from({ length: 5 }, (_, i) => {
              const o = pick[i] ?? pick[pick.length - 1];
              return rgbToHex([o[0], o[1], o[2]]);
            });
            setSwatches((prev) =>
              prev.every((v, idx) => v === nextHex[idx]) ? prev : nextHex
            );
          }
        } else {
          sim.ang += sim.spin * dt;
          sim.spin += (0.3 - sim.spin) * Math.min(1, dt * 0.8);
          const k = Math.min(w / 5, h / 4.1);
          const ca = Math.cos(sim.ang);
          const sa = Math.sin(sim.ang);
          const cb = Math.cos(sim.tilt);
          const sb = Math.sin(sim.tilt);
          const Q = TOWER.P.map(([x, y, z]) => {
            const a = x * ca - z * sa;
            const b = x * sa + z * ca;
            const d = 6.6 / (6.6 + b);
            const e = y - 1.1;
            return [w / 2 + a * k * d, h / 2 - (e * cb - b * sb) * k * d, b] as const;
          });
          g.lineWidth = 1.2;
          g.strokeStyle = LAMP;
          for (const [a, b] of TOWER.E) {
            g.globalAlpha = Math.max(
              0.1,
              Math.min(1, 0.55 - (Q[a][2] + Q[b][2]) * 0.22)
            );
            g.beginPath();
            g.moveTo(Q[a][0], Q[a][1]);
            g.lineTo(Q[b][0], Q[b][1]);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
      },
      { fps: 30 }
    );

    return () => stop();
  }, [viewerRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    if (page !== 3) return;
    const cv = e.currentTarget;
    cv.setPointerCapture(e.pointerId);
    let lastX = e.clientX;
    let lastY = e.clientY;
    const onMove = (m: PointerEvent): void => {
      const sim = simRef.current;
      sim.ang -= (m.clientX - lastX) * 0.012;
      sim.spin = -(m.clientX - lastX) * 0.4;
      sim.tilt = Math.max(-0.05, Math.min(1.1, sim.tilt + (m.clientY - lastY) * 0.008));
      lastX = m.clientX;
      lastY = m.clientY;
    };
    const onUp = (): void => {
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerup", onUp);
      cv.removeEventListener("pointercancel", onUp);
    };
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onUp);
  };

  return (
    <div className="mod sc">
      <div className="lb">
        <span>Screen</span>
        <span className="sub">{SUBTITLES[page]}</span>
      </div>
      <div className="glass">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          style={{
            cursor: page === 3 ? "grab" : undefined,
            touchAction: page === 3 ? "pan-y" : undefined,
          }}
        />
        <div className="cols" hidden={page !== 2}>
          {swatches.map((hex, idx) => (
            <button
              key={idx}
              type="button"
              style={{ background: hex }}
              aria-label={`Copy the color ${hex}`}
              onClick={() => void copyText(hex, `${hex} copied`)}
            >
              <span>{hex}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="pg">
        {TAB_LABELS.map((label, idx) => (
          <button
            key={label}
            type="button"
            data-p={idx}
            className={page === idx ? "on" : undefined}
            aria-pressed={page === idx}
            onClick={() => setPage(idx as ScreenTab)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
