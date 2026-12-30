"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { SHOTS } from "@/data/site-data";
import { PROMPTS } from "@/data/unlocked-content";
import { copyText } from "@/lib/clipboard";
import { isReducedMotion, isTouchDevice } from "@/lib/clock";
import { assetUrl } from "@/lib/paths";
import { createViewer } from "@/lib/viewer";
import type { ViewerInstance } from "@/types/brick";
import { CopyIcon } from "./Icons";

interface PromptsSectionProps {
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onWatchPart: (index: number) => void;
}

function renderFormattedPrompt(text: string) {
  const lines = text.split("\n");
  return lines.map((line, idx) => {
    const match = /^([A-Z]{3,}:|[A-Z][\w ]{2,28}:)(.*)$/.exec(line);
    return (
      <Fragment key={idx}>
        {match ? (
          <>
            <b>{match[1]}</b>
            {match[2]}
          </>
        ) : (
          line
        )}
        {idx < lines.length - 1 ? "\n" : null}
      </Fragment>
    );
  });
}

export function PromptsSection({
  selectedIndex,
  onSelectIndex,
  onWatchPart,
}: PromptsSectionProps) {
  const [animKey, setAnimKey] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isNarrow, setIsNarrow] = useState(false);

  const pressRef = useRef<HTMLDivElement | null>(null);
  const liveViewerRef = useRef<ViewerInstance | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeHoverRef = useRef<number | null>(null);
  const imContainersRef = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const updateNarrow = (): void => {
      setIsNarrow(isTouchDevice() || window.innerWidth < 981);
    };
    updateNarrow();
    window.addEventListener("resize", updateNarrow);
    return () => window.removeEventListener("resize", updateNarrow);
  }, []);

  useEffect(() => {
    return () => {
      liveViewerRef.current?.kill();
      liveViewerRef.current = null;
      liveCanvasRef.current?.remove();
      liveCanvasRef.current = null;
    };
  }, []);

  const handleSelect = (i: number): void => {
    onSelectIndex(i);
    if (!isReducedMotion()) {
      setAnimKey((k) => k + 1);
    }
    if (window.innerWidth < 981) {
      pressRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };

  const handleCardEnter = async (i: number): Promise<void> => {
    if (isTouchDevice() || isReducedMotion()) return;
    activeHoverRef.current = i;
    const holder = imContainersRef.current[i];
    if (!holder) return;

    if (!liveCanvasRef.current) {
      const cv = document.createElement("canvas");
      cv.setAttribute("aria-hidden", "true");
      liveCanvasRef.current = cv;
    }
    if (!liveViewerRef.current) {
      const V = createViewer(liveCanvasRef.current, {
        max: 800,
        pause: () => activeHoverRef.current === null,
      });
      V.step = (dt) => {
        if (activeHoverRef.current !== null) {
          V.w = Math.min(3, V.w + dt * 1.25);
        }
      };
      liveViewerRef.current = V;
    }

    const V = liveViewerRef.current;
    V.w = 0;
    holder.append(liveCanvasRef.current);
    const ok = await V.load({ img: SHOTS[i].cardImg });
    if (ok && activeHoverRef.current === i) {
      setHoveredIdx(i);
    }
  };

  const handleCardLeave = (i: number): void => {
    if (activeHoverRef.current === i) {
      activeHoverRef.current = null;
      setHoveredIdx(null);
      liveCanvasRef.current?.remove();
    }
  };

  const shot = SHOTS[selectedIndex] ?? SHOTS[0];
  const prompt = PROMPTS[shot.id];

  return (
    <section className="sec" id="prompts">
      <h2>Every part has its own prompt</h2>
      <p className="sub">
        Pick a brick and its prompt is printed. Paste it into Claude Code, change
        the first line, and the part is made for your own place.
      </p>
      <div className="pm">
        <div
          className="bricks"
          style={
            isNarrow
              ? { gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }
              : undefined
          }
        >
          {SHOTS.map((s, i) => {
            const row = Math.floor(i / 3);
            const leadingGap = !isNarrow && row % 2 === 1 && i % 3 === 0;
            const trailingGap = !isNarrow && row % 2 === 0 && i % 3 === 2;
            const isSelected = selectedIndex === i;
            const isLive = hoveredIdx === i;

            return (
              <Fragment key={s.id}>
                {leadingGap ? <i className="gap" aria-hidden="true" /> : null}
                <button
                  type="button"
                  className={`bk${isSelected ? " on" : ""}${isLive ? " live" : ""}`}
                  data-i={i}
                  aria-pressed={isSelected}
                  onClick={() => handleSelect(i)}
                  onPointerEnter={() => void handleCardEnter(i)}
                  onPointerLeave={() => handleCardLeave(i)}
                >
                  <span>{i + 1}</span>
                  <i
                    className="im"
                    ref={(el) => {
                      imContainersRef.current[i] = el;
                    }}
                  >
                    <img src={assetUrl(s.cardImg)} alt="" loading="lazy" />
                  </i>
                  <b>{s.title}</b>
                </button>
                {trailingGap ? <i className="gap" aria-hidden="true" /> : null}
              </Fragment>
            );
          })}
        </div>

        <div ref={pressRef} className="press">
          <div className="lip" />
          <div className="feed">
            <article
              key={`${shot.id}-${animKey}`}
              className={`paper${animKey > 0 ? " go" : ""}`}
            >
              <div className="m">
                <span>Part {selectedIndex + 1} of 12</span>
                <span>{shot.files.map((f) => f.name).join(", ")}</span>
              </div>
              <h3>{shot.title}</h3>
              <div className="txt" tabIndex={0}>
                {renderFormattedPrompt(prompt.text)}
              </div>
              <p className="ck">
                <b>How to check it.</b> {prompt.check}
              </p>
              <div className="acts">
                <button
                  type="button"
                  className="btn o cpy"
                  onClick={() =>
                    void copyText(prompt.text, `Prompt ${selectedIndex + 1} copied`)
                  }
                >
                  <CopyIcon />
                  Copy the prompt
                </button>
                <button
                  type="button"
                  className="btn q see"
                  onClick={() => onWatchPart(selectedIndex)}
                >
                  Watch it being built
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
