"use client";

import Link from "next/link";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
import { SHOTS, SITE_CONFIG, STAGES } from "@/data/site-data";
import { ease, isReducedMotion } from "@/lib/clock";
import { assetUrl } from "@/lib/paths";
import { createViewer } from "@/lib/viewer";
import type { LookTool, ShotItem, ViewerInstance } from "@/types/brick";
import {
  AgainIcon,
  BrickLogo,
  PauseIcon,
  PlayIcon,
  SplitIcon,
} from "./Icons";
import { MachineScreen, type MachineScreenHandle } from "./MachineScreen";

const HOLD = 9.6;
const FILM = 13.4;

function builtStage(t: number): number {
  let w = 0;
  for (let k = 0; k < 3; k++) {
    w += ease.sat((t - 0.7 - k * 1.7) / 1.45);
  }
  return w;
}

const rad = (a: number): number => (a * Math.PI) / 180;
function arcPath(r: number, a: number, b: number): string {
  const p = (q: number): string =>
    `${(60 + Math.sin(rad(q)) * r).toFixed(2)} ${(60 - Math.cos(rad(q)) * r).toFixed(2)}`;
  return `M${p(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}`;
}

const DIAL_TICKS = Array.from({ length: 31 }, (_, i) => {
  const a = rad(-135 + i * 9);
  const r = i % 10 ? 45.5 : 43.5;
  return {
    d: `M${(60 + Math.sin(a) * r).toFixed(1)} ${(60 - Math.cos(a) * r).toFixed(1)}L${(60 + Math.sin(a) * 48).toFixed(1)} ${(60 - Math.cos(a) * 48).toFixed(1)}`,
    sw: i % 10 ? 0.8 : 1.8,
  };
});

export interface MachineStageHandle {
  selectPart: (index: number) => void;
}

interface MachineStageProps {
  ref?: Ref<MachineStageHandle>;
  onOpenPrompt: (index: number) => void;
}

export function MachineStage({ ref, onOpenPrompt }: MachineStageProps) {
  const [shotIndex, setShotIndex] = useState(0);
  const [stageIndex, setStageIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tool, setTool] = useState<LookTool>("");
  const [typedTease, setTypedTease] = useState("");
  const [speedSlider, setSpeedSlider] = useState(0);

  const rootRef = useRef<HTMLElement | null>(null);
  const standRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inRef = useRef<HTMLDivElement | null>(null);
  const cutRef = useRef<HTMLDivElement | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);
  const rotRef = useRef<SVGGElement | null>(null);
  const litRef = useRef<SVGPathElement | null>(null);
  const machRef = useRef<HTMLDivElement | null>(null);
  const screenRef = useRef<MachineScreenHandle | null>(null);
  const viewerRef = useRef<ViewerInstance | null>(null);

  const tagRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const leaderRefs = useRef<(SVGGElement | null)[]>([]);
  const keyProgressRefs = useRef<(HTMLElement | null)[]>([]);

  const stateRef = useRef({
    i: 0,
    time: 0,
    off: false,
    held: -1,
    free: -1,
    tool: "" as LookTool,
    stage: -1,
    rate: 1,
    loadSeq: 0,
  });

  const getLen = useCallback((): number => {
    const st = stateRef.current;
    const V = viewerRef.current;
    const hasVideo = Boolean(SHOTS[st.i]?.film && V?.video());
    return (hasVideo ? FILM : HOLD) / st.rate;
  }, []);

  const updateCutPosition = useCallback(() => {
    const V = viewerRef.current;
    const cut = cutRef.current;
    if (!V || !cut) return;
    cut.style.left = `${(V.box[0] + V.box[2] * V.cmp) * 100}%`;
  }, []);

  const setHalf = useCallback(
    (x: number) => {
      const V = viewerRef.current;
      const cut = cutRef.current;
      if (!V) return;
      V.cmp = ease.sat(x);
      cut?.setAttribute("aria-valuenow", String(Math.round(V.cmp * 100)));
      V.redraw?.();
      updateCutPosition();
    },
    [updateCutPosition]
  );

  const layoutTags = useCallback(() => {
    const inEl = inRef.current;
    const cv = canvasRef.current;
    const V = viewerRef.current;
    const idx = stateRef.current.i;
    if (!inEl || !cv || !V || window.innerWidth <= 980 || idx < 0) return;

    const box = inEl.getBoundingClientRect();
    const r = cv.getBoundingClientRect();
    const [bx, by, bw, bh] = V.box;
    const points = SHOTS[idx].spots
      .map(([x, y], k) => ({
        k,
        x: r.left - box.left + (bx + bw * x) * r.width,
        y: r.top - box.top + (1 - by - bh * (1 - y)) * r.height,
      }))
      .sort((a, b) => a.x - b.x);

    const H = box.height;
    const low = H < 420;
    const sides: [number, "l" | "r"][] = [
      [0, "l"],
      [2, "r"],
    ];

    for (const [start, side] of sides) {
      points
        .slice(start, start + 2)
        .sort((a, b) => a.y - b.y)
        .forEach((p, j) => {
          const tag = tagRefs.current[p.k];
          const g = leaderRefs.current[p.k];
          if (!tag || !g) return;
          const top = H * (low ? [0.42, 0.72] : [0.44, 0.7])[j];
          tag.classList.remove("l", "r");
          tag.classList.add(side);
          tag.style.top = `${top}px`;
          const w = tag.offsetWidth;
          const x = side === "l" ? w + 3 : box.width - w - 3;
          const y = top + 17;
          const d = side === "l" ? 1 : -1;
          const path = g.firstElementChild;
          const circle = g.lastElementChild;
          path?.setAttribute("d", `M${x} ${y}h${d * 26}L${p.x} ${p.y}`);
          circle?.setAttribute("cx", String(p.x));
          circle?.setAttribute("cy", String(p.y));
        });
    }
  }, []);

  const applyTool = useCallback(
    (next: LookTool) => {
      const V = viewerRef.current;
      const cv = canvasRef.current;
      const st = stateRef.current;
      st.tool = next;
      setTool(next);
      if (!V || !cv) return;
      V.pts = next === "dots" ? 1 : 0;
      V.lens = null;
      V.cmp = -1;
      if (next === "split") {
        setHalf(0.5);
      } else if (next === "lens") {
        const radius = Math.min(150, (standRef.current?.clientHeight ?? 500) * 0.27);
        V.lens = [cv.clientWidth / 2, cv.clientHeight / 2, radius];
      }
      V.redraw?.();
    },
    [setHalf]
  );

  const selectStage = useCallback(
    (k: number) => {
      const st = stateRef.current;
      const V = viewerRef.current;
      st.held = k;
      st.off = true;
      setPaused(true);
      if (st.tool === "split" || st.tool === "lens") applyTool("");
      if (V) {
        V.w = k;
        V.redraw?.();
      }
    },
    [applyTool]
  );

  const typingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const go = useCallback(
    async (rawIndex: number) => {
      const i = ((rawIndex % 12) + 12) % 12;
      const s = SHOTS[i];
      const st = stateRef.current;
      const V = viewerRef.current;
      const me = ++st.loadSeq;

      st.i = i;
      st.time = 0;
      st.held = -1;
      st.free = -1;
      st.off = false;
      st.stage = -1;
      setShotIndex(i);
      setPaused(false);
      setStageIndex(0);

      if (V && !isReducedMotion()) V.w = 0;
      if (st.tool === "split" || st.tool === "lens") applyTool("");

      keyProgressRefs.current.forEach((bar, idx) => {
        if (bar && idx !== i) bar.style.setProperty("--p", "0");
      });

      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
      if (isReducedMotion()) {
        setTypedTease(s.tease);
      } else {
        setTypedTease("");
        let n = 0;
        typingTimerRef.current = setInterval(() => {
          n += 2;
          setTypedTease(s.tease.slice(0, n));
          if (n >= s.tease.length && typingTimerRef.current) {
            clearInterval(typingTimerRef.current);
            typingTimerRef.current = null;
          }
        }, 36);
      }

      if (!V) return;
      const wide = window.innerWidth > 980;
      const ok = await V.load({
        img: s.img,
        film: s.film ?? null,
        side: s.side ?? 0,
        scale: wide ? (s.scale ?? 1) : s.film ? 1.4 : 1,
        fill: s.fill ?? 1,
      });
      if (!ok || me !== st.loadSeq) return;
      V.redraw?.();
      layoutTags();
      setTimeout(() => {
        if (me === st.loadSeq) {
          const preload = new Image();
          preload.src = assetUrl(SHOTS[(i + 1) % 12].img);
        }
      }, 900);
    },
    [applyTool, layoutTags]
  );

  useImperativeHandle(
    ref,
    () => ({
      selectPart(index: number) {
        void go(index);
      },
    }),
    [go]
  );

  useEffect(() => {
    const cv = canvasRef.current;
    const stand = standRef.current;
    if (!cv || !stand) return;

    const wide = window.innerWidth > 980;
    const V = createViewer(cv, {
      max: 2560,
      probe: true,
      room: wide ? [6, 300, 26, 300] : [8, 10, 22, 10],
      pause: () => stateRef.current.off,
    });
    viewerRef.current = V;

    V.step = (dt) => {
      const st = stateRef.current;
      if (st.i < 0) return;
      const totalLen = getLen();
      if (st.free < 0 && st.held < 0 && !st.off) {
        st.time += dt;
        V.w = builtStage(st.time * st.rate);
        if (st.time > totalLen) {
          void go(st.i + 1);
          return;
        }
      }
      const w = st.free >= 0 ? st.free : st.held >= 0 ? st.held : V.w;
      const k = Math.min(3, Math.floor(w + 0.02));
      rotRef.current?.setAttribute(
        "transform",
        `rotate(${(-135 + w * 90).toFixed(1)} 60 60)`
      );
      litRef.current?.setAttribute(
        "stroke-dasharray",
        `${((w / 3) * 100).toFixed(1)} 200`
      );
      if (st.tool === "split") updateCutPosition();
      if (k !== st.stage) {
        st.stage = k;
        setStageIndex(k);
      }
      const bar = keyProgressRefs.current[st.i];
      if (bar) {
        bar.style.setProperty("--p", Math.min(1, st.time / totalLen).toFixed(3));
      }
      screenRef.current?.tick(dt, V, {
        shotIndex: st.i,
        paused: st.off,
        rate: st.rate,
      });
    };

    const ro = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        layoutTags();
        V.redraw?.();
      });
    });
    ro.observe(stand);

    const onKeyDown = (e: KeyboardEvent): void => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        /INPUT|TEXTAREA/.test((e.target as HTMLElement | null)?.tagName ?? "")
      ) {
        return;
      }
      const machBottom = machRef.current?.getBoundingClientRect().bottom ?? 0;
      if (machBottom < 60) return;
      if (e.key === "ArrowRight") {
        void go(stateRef.current.i + 1);
      } else if (e.key === "ArrowLeft") {
        void go(stateRef.current.i - 1);
      } else if (
        e.key === " " &&
        !/BUTTON|A/.test((e.target as HTMLElement | null)?.tagName ?? "")
      ) {
        const st = stateRef.current;
        st.off = !st.off;
        if (!st.off) {
          st.held = -1;
          if (st.tool === "split" || st.tool === "lens") applyTool("");
        }
        setPaused(st.off);
      } else if (/^[1-4]$/.test(e.key)) {
        selectStage(Number(e.key) - 1);
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);

    void go(0);

    return () => {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
      window.removeEventListener("keydown", onKeyDown);
      ro.disconnect();
      V.kill();
      viewerRef.current = null;
    };
  }, [applyTool, getLen, go, layoutTags, selectStage, updateCutPosition]);

  const handleCutPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const update = (ev: PointerEvent | React.PointerEvent): void => {
      const cv = canvasRef.current;
      const V = viewerRef.current;
      if (!cv || !V) return;
      const r = cv.getBoundingClientRect();
      const x = ev.clientX - r.left;
      setHalf((x / r.width - V.box[0]) / V.box[2]);
    };
    update(e);
    const onMove = (m: PointerEvent): void => update(m);
    const onUp = (): void => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      target.removeEventListener("pointercancel", onUp);
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onUp);
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if ((e.target as HTMLElement).closest("button")) return;
    const dial = e.currentTarget;
    const V = viewerRef.current;
    const st = stateRef.current;
    if (!V) return;
    dial.setPointerCapture(e.pointerId);

    const angleOf = (ev: { clientX: number; clientY: number }): number => {
      const r = dial.getBoundingClientRect();
      return (
        (Math.atan2(
          ev.clientX - r.left - r.width / 2,
          r.top + r.height / 2 - ev.clientY
        ) *
          180) /
        Math.PI
      );
    };

    const dragState = {
      a: angleOf(e),
      w: Math.max(0, st.held >= 0 ? st.held : V.w),
    };
    st.free = dragState.w;
    st.off = true;
    setPaused(true);

    const onMove = (m: PointerEvent): void => {
      const a = angleOf(m);
      let d = a - dragState.a;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      dragState.a = a;
      dragState.w = Math.max(0, Math.min(3, dragState.w + d / 90));
      st.free = dragState.w;
      V.w = dragState.w;
      V.redraw?.();
    };
    const onUp = (): void => {
      dial.removeEventListener("pointermove", onMove);
      dial.removeEventListener("pointerup", onUp);
      dial.removeEventListener("pointercancel", onUp);
      const snapped = Math.max(0, Math.min(3, Math.round(st.free)));
      st.free = -1;
      selectStage(snapped);
    };
    dial.addEventListener("pointermove", onMove);
    dial.addEventListener("pointerup", onUp);
    dial.addEventListener("pointercancel", onUp);
  };

  const handleStandPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (stateRef.current.tool !== "lens") return;
    const cv = canvasRef.current;
    const V = viewerRef.current;
    if (!cv || !V) return;
    const r = cv.getBoundingClientRect();
    const radius = Math.min(150, (standRef.current?.clientHeight ?? 500) * 0.27);
    V.lens = [e.clientX - r.left, e.clientY - r.top, radius];
    V.redraw?.();
  };

  const handleTogglePlay = (): void => {
    const st = stateRef.current;
    st.off = !st.off;
    if (!st.off) {
      st.held = -1;
      if (st.tool === "split" || st.tool === "lens") applyTool("");
    }
    setPaused(st.off);
  };

  const handleRedo = (): void => {
    const st = stateRef.current;
    applyTool("");
    st.time = 0;
    st.held = -1;
    st.off = false;
    setPaused(false);
  };

  const handleToggleTool = (k: Exclude<LookTool, "">): void => {
    const st = stateRef.current;
    const V = viewerRef.current;
    const turningOn = st.tool !== k;
    if (turningOn && k !== "grid") {
      st.held = 3;
      if (V) V.w = 3;
    } else {
      st.held = st.off ? st.held : -1;
    }
    applyTool(turningOn ? k : "");
  };

  const handleSpeedChange = (val: number): void => {
    const st = stateRef.current;
    const progress = st.time / getLen();
    st.rate = Math.pow(2.6, val);
    st.time = progress * getLen();
    setSpeedSlider(val);
  };

  const currentShot: ShotItem = SHOTS[shotIndex] ?? SHOTS[0];

  const renderBrickKey = (s: ShotItem, i: number) => (
    <button
      key={s.id}
      type="button"
      className={`key${shotIndex === i ? " on" : ""}`}
      data-i={i}
      title={s.title}
      aria-label={`Part ${i + 1}: ${s.title}`}
      aria-pressed={shotIndex === i}
      onClick={() => void go(i)}
    >
      <span>{i + 1}</span>
      <img src={assetUrl(s.thumb)} alt="" />
      <u
        ref={(el) => {
          keyProgressRefs.current[i] = el;
        }}
      />
    </button>
  );

  return (
    <section
      ref={rootRef}
      className={`first${paused ? " off" : ""}`}
      id="machine"
      aria-label="The machine"
    >
      <header className="nav">
        <h1>
          <BrickLogo />
          Brick by Brick
        </h1>
        <a href="#prompts">Prompts</a>
        <a href="#files">Files</a>
        <a href="#guide">Guide</a>
        <a href="#tools">Tools</a>
        <Link href={SITE_CONFIG.gameRoute} className="btn o">
          Play Down the Wall
        </Link>
        <a href="#files" className="btn go">
          Get the code
        </a>
      </header>

      <div
        ref={standRef}
        className="stand"
        data-tool={tool}
        tabIndex={-1}
        onPointerMove={handleStandPointerMove}
      >
        <canvas ref={canvasRef} aria-hidden="true" />
        <div
          className={`wallgrid${tool === "grid" ? " on" : ""}`}
          aria-hidden="true"
        />
        <div
          ref={cutRef}
          className="cut"
          role="slider"
          tabIndex={0}
          aria-label="Drawing or finished"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={50}
          onPointerDown={handleCutPointerDown}
          onKeyDown={(e) => {
            const d = e.key === "ArrowLeft" ? -0.04 : e.key === "ArrowRight" ? 0.04 : 0;
            if (d && viewerRef.current) {
              e.preventDefault();
              e.stopPropagation();
              setHalf(viewerRef.current.cmp + d);
            }
          }}
        >
          <i>
            <SplitIcon />
          </i>
        </div>

        <div ref={inRef} className="in">
          <div className="tt">
            <span className="no">Part {shotIndex + 1} of 12</span>
            <h2>{currentShot.title}</h2>
            <p>{currentShot.summary}</p>
          </div>
          <div className="fact">
            <b>{currentShot.fact}</b>
            <span>in the game Down the Wall</span>
            <div className="fl">
              {currentShot.files.map((f) => (
                <span key={f.name}>
                  {f.name}, {f.lines.toLocaleString("en")} lines
                </span>
              ))}
            </div>
          </div>
          <div className="tags">
            <svg aria-hidden="true">
              {STAGES.map((stageName, k) => (
                <g
                  key={stageName}
                  ref={(el) => {
                    leaderRefs.current[k] = el;
                  }}
                  className={k <= stageIndex ? "on" : undefined}
                >
                  <path pathLength={1} />
                  <circle r="4.5" />
                </g>
              ))}
            </svg>
            {STAGES.map((stageName, k) => (
              <button
                key={stageName}
                ref={(el) => {
                  tagRefs.current[k] = el;
                }}
                type="button"
                className={`tag${k <= stageIndex ? " on" : ""}${k === stageIndex ? " now" : ""}`}
                data-k={k}
                onClick={() => selectStage(k)}
              >
                <b>{stageName}</b>
                <span>{currentShot.notes[k]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div ref={machRef} className="mach">
        <div className="mod kn">
          <div className="lb">Stage</div>
          <div
            ref={dialRef}
            className="dial"
            role="slider"
            tabIndex={0}
            aria-label="Stage of the building"
            aria-valuemin={1}
            aria-valuemax={4}
            aria-valuenow={stageIndex + 1}
            aria-valuetext={STAGES[stageIndex]}
            onPointerDown={handleDialPointerDown}
            onKeyDown={(e) => {
              const delta =
                e.key === "ArrowLeft" || e.key === "ArrowDown"
                  ? -1
                  : e.key === "ArrowRight" || e.key === "ArrowUp"
                    ? 1
                    : 0;
              if (delta) {
                e.preventDefault();
                e.stopPropagation();
                selectStage(Math.max(0, Math.min(3, stageIndex + delta)));
              }
            }}
          >
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <defs>
                <radialGradient id="kg" cx=".36" cy=".26" r=".9">
                  <stop offset="0" stopColor="#fff" />
                  <stop offset=".6" stopColor="#DDE2E8" />
                  <stop offset="1" stopColor="#A9B3BE" />
                </radialGradient>
              </defs>
              <path
                d={arcPath(53, -135, 135)}
                fill="none"
                stroke="#AAB4BF"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <path
                ref={litRef}
                className="lit"
                pathLength={100}
                d={arcPath(53, -135, 135)}
                fill="none"
                stroke="#F04E14"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="0 200"
              />
              {DIAL_TICKS.map((tick, idx) => (
                <path
                  key={idx}
                  d={tick.d}
                  stroke="#5F6A78"
                  strokeWidth={tick.sw}
                />
              ))}
              <circle cx="60" cy="65" r="38" fill="#1b1f26" opacity=".22" />
              <circle
                cx="60"
                cy="60"
                r="38"
                fill="url(#kg)"
                stroke="#97A2AE"
                strokeWidth=".8"
              />
              <g ref={rotRef} className="rot">
                <circle
                  cx="60"
                  cy="60"
                  r="28"
                  fill="#F4F6F8"
                  stroke="#C6CDD5"
                  strokeWidth=".8"
                />
                <path
                  d="M60 26v17"
                  stroke="#F04E14"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </g>
            </svg>
            {STAGES.map((stageName, k) => (
              <button
                key={stageName}
                type="button"
                tabIndex={-1}
                data-k={k}
                className={stageIndex === k ? "on" : undefined}
                onClick={() => selectStage(k)}
              >
                {stageName}
              </button>
            ))}
          </div>
          <div className="pp">
            <button
              type="button"
              className="btn o play"
              aria-label={paused ? "Go on" : "Stop"}
              onClick={handleTogglePlay}
            >
              <PlayIcon className="a" />
              <PauseIcon className="b" />
            </button>
            <button
              type="button"
              className="btn q redo"
              aria-label="Build it again"
              title="Build it again"
              onClick={handleRedo}
            >
              <AgainIcon />
            </button>
          </div>
        </div>

        <div className="mod ky">
          <div className="lb">12 parts of the game</div>
          <div className="wallk">
            {SHOTS.slice(0, 6).map((s, i) => renderBrickKey(s, i))}
            <i className="half" />
            <i className="half" />
            {SHOTS.slice(6).map((s, i) => renderBrickKey(s, i + 6))}
          </div>
        </div>

        <MachineScreen ref={screenRef} viewerRef={viewerRef} />

        <div className="mod sw">
          <div className="lb">Look closer</div>
          <div className="tg">
            {(
              [
                ["split", "Half"],
                ["lens", "Lens"],
                ["grid", "Grid"],
                ["dots", "Dots"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-k={k}
                aria-pressed={tool === k}
                onClick={() => handleToggleTool(k)}
              >
                <i />
                {label}
              </button>
            ))}
          </div>
          <div className="fd">
            <label htmlFor="rate">
              <span>Slow</span>
              <span>Fast</span>
            </label>
            <input
              id="rate"
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={speedSlider}
              aria-label="Speed of the building"
              onChange={(e) => handleSpeedChange(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="mod wn">
          <b>{STAGES[stageIndex]}.</b> {currentShot.notes[stageIndex]}
        </div>
      </div>

      <div className="slot">
        <button
          type="button"
          aria-label="Read the whole prompt"
          onClick={() => onOpenPrompt(shotIndex)}
        >
          <code>{typedTease}</code>
          <em>Read and copy it</em>
        </button>
      </div>
    </section>
  );
}
