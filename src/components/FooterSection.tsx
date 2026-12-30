"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { SITE_CONFIG } from "@/data/site-data";
import { createViewer } from "@/lib/viewer";
import type { ViewerInstance } from "@/types/brick";

export function FooterSection() {
  const footRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const foot = footRef.current;
    const cv = canvasRef.current;
    if (!foot || !cv) return;

    let viewer: ViewerInstance | null = null;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || viewer) return;
        io.disconnect();
        const wide = window.innerWidth > 900;
        viewer = createViewer(cv, { max: 1900 });
        viewer.w = 3;
        void viewer.load({
          img: "m/away_final.webp",
          film: "away",
          side: 0.12,
          scale: wide ? 1.3 : 1.7,
          dx: wide ? 0.09 : 0,
        });
      },
      { rootMargin: "500px" }
    );
    io.observe(foot);

    return () => {
      io.disconnect();
      viewer?.kill();
    };
  }, []);

  return (
    <footer ref={footRef} className="sec" id="foot">
      <div className="end">
        <canvas ref={canvasRef} aria-hidden="true" />
        <div>
          <h2>Now ride it</h2>
          <p>
            The game runs in your browser. From the first tower to the gate it
            takes about 90 seconds.
          </p>
          <div className="acts">
            <Link className="btn o" href={SITE_CONFIG.gameRoute}>
              Play Down the Wall
            </Link>
            <Link className="btn q" href={`${SITE_CONFIG.gameRoute}?bot=1`}>
              Watch autopilot
            </Link>
          </div>
        </div>
      </div>
      <p className="low">
        Made by{" "}
        <a
          href={`https://x.com/${SITE_CONFIG.handle}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <b>@{SITE_CONFIG.handle}</b>
        </a>{" "}
        (
        <a
          href={SITE_CONFIG.xPostUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          original post
        </a>
        ) with Claude Opus 5.6, three.js (MIT), Jolt Physics (MIT) and stone
        scans from Poly Haven (CC0).
      </p>
    </footer>
  );
}
