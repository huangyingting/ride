"use client";

import { useMemo, useRef, useState } from "react";
import { GUIDE_STEPS } from "@/data/unlocked-content";
import { copyText } from "@/lib/clipboard";

const towerX = (i: number): number => 62 + i * 122;
const towerY = (i: number): number => 62 + i * 9;

interface WallBrick {
  key: string;
  x: number;
  y: number;
  w: number;
  opacity: number;
}

export function GuideSection() {
  const [stepIndex, setStepIndex] = useState(0);
  const trailRef = useRef<HTMLDivElement | null>(null);

  const wallBricks = useMemo<WallBrick[]>(() => {
    const out: WallBrick[] = [];
    for (let i = 0; i < 74; i++) {
      const x = i * 15;
      const y = 62 + ((x - 62) / 122) * 9 + 6;
      for (let r = 0; r < 3; r++) {
        out.push({
          key: `b-${i}-${r}`,
          x: x + (r % 2 ? 6 : 0),
          y: Number((y + r * 8).toFixed(1)),
          w: 13.5,
          opacity: Number((1 - r * 0.3).toFixed(2)),
        });
      }
      if (i % 2) {
        out.push({
          key: `c-${i}`,
          x,
          y: Number((y - 7).toFixed(1)),
          w: 9,
          opacity: 1,
        });
      }
    }
    return out;
  }, []);

  const selectStep = (i: number): void => {
    setStepIndex(i);
    const trail = trailRef.current;
    if (trail && trail.scrollWidth > trail.clientWidth + 4) {
      trail.scrollTo({
        left: (towerX(i) / 1100) * trail.scrollWidth - trail.clientWidth / 2,
        behavior: "smooth",
      });
    }
  };

  const current = GUIDE_STEPS[stepIndex] ?? GUIDE_STEPS[0];
  const paragraphs = current.text.split("\n").filter(Boolean);

  return (
    <section className="sec" id="guide">
      <h2>The way from an empty folder to a public link</h2>
      <p className="sub">
        Nine stops, in the order that worked for me. Press a tower.
      </p>
      <div ref={trailRef} className="trail">
        <svg viewBox="0 0 1100 206" role="group" aria-label="Steps">
          {wallBricks.map((brick) => (
            <rect
              key={brick.key}
              x={brick.x}
              y={brick.y}
              width={brick.w}
              height={6.6}
              rx={1}
              fill="#AAB4BF"
              opacity={brick.opacity}
            />
          ))}
          {GUIDE_STEPS.map((step, i) => {
            const isCurrent = i === stepIndex;
            const isDone = i < stepIndex;
            return (
              <g
                key={step.title}
                role="button"
                tabIndex={0}
                aria-label={`Step ${i + 1}: ${step.title}`}
                aria-pressed={isCurrent}
                className={isCurrent ? "on" : isDone ? "ok" : undefined}
                transform={`translate(${towerX(i)} ${towerY(i)})`}
                onClick={() => selectStep(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectStep(i);
                  }
                }}
              >
                <rect x="-50" y="-52" width="100" height="126" fill="transparent" />
                <path
                  className="bd"
                  d="M-24 -44h11v8h7.5v-8h11v8h7.5v-8h11v10l-4 5V34h-40V-29l-4 -5z"
                />
                <path d="M-8 34V20a8 8 0 0 1 16 0v14z" fill="#1B1F26" />
                <text y="4">{i + 1}</text>
                <text className="nm" y="58">
                  {step.shortTitle}
                </text>
              </g>
            );
          })}
          <g
            className="rd"
            style={{
              transform: `translate(${towerX(stepIndex) + 60}px, ${towerY(stepIndex) + 4}px)`,
            }}
          >
            <g
              fill="none"
              stroke="#1B1F26"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="-9" cy="-7" r="6.5" />
              <circle cx="11" cy="-7" r="6.5" />
              <path d="M-9 -7h7l8-10h-10l3 10M11 -7 6 -21M-4 -18l6-9 7 6" />
              <circle cx="5" cy="-32" r="4" fill="#F04E14" stroke="none" />
            </g>
          </g>
        </svg>
      </div>

      <div className="stop">
        <div>
          <h3>{current.title}</h3>
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
          <div className="acts">
            {stepIndex < GUIDE_STEPS.length - 1 ? (
              <button
                type="button"
                className="btn fw"
                onClick={() => selectStep(stepIndex + 1)}
              >
                Ride to stop {stepIndex + 2}
              </button>
            ) : null}
          </div>
        </div>
        {current.cmd ? (
          <div className="cmd">
            <code>{current.cmd}</code>
            <button
              type="button"
              className="btn q"
              onClick={() => void copyText(current.cmd!, "Command copied")}
            >
              Copy
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
