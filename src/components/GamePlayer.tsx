"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { assetUrl } from "@/lib/paths";
import { ArrowLeftIcon, ExpandIcon } from "./Icons";

type GameScreenState = "load" | "menu" | "play" | "pause" | "end";

const SEARCH_EVENT = "dtw:searchchange";

function subscribeLocationSearch(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  window.addEventListener(SEARCH_EVENT, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(SEARCH_EVENT, callback);
  };
}

function getLocationSearch(): string {
  return window.location.search;
}

function getServerLocationSearch(): string {
  return "";
}

const CONTROL_ROWS: readonly [string, string][] = [
  ["W / ↑", "Pedal"],
  ["S / ↓", "Brake"],
  ["A / D / ← / →", "Lean, turn & whip in air"],
  ["Space", "Hold & release to jump"],
  ["Shift / E", "No hands / Superman in air"],
  ["Mouse", "Look around"],
  ["R", "Back to last tower"],
  ["Esc", "Pause"],
];

export function GamePlayer() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [gameState, setGameState] = useState<GameScreenState>("load");
  const [showHelp, setShowHelp] = useState(false);

  const rawSearch = useSyncExternalStore(
    subscribeLocationSearch,
    getLocationSearch,
    getServerLocationSearch
  );
  const searchParams = new URLSearchParams(rawSearch);
  const botMode = searchParams.get("bot") === "1";

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; state?: string } | null;
      if (data?.type === "dtw:state" && data.state) {
        const next = data.state as GameScreenState;
        setGameState(next);
        if (next === "play") {
          setShowHelp(false);
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const toggleBotMode = (): void => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("bot") === "1") params.delete("bot");
    else params.set("bot", "1");
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", nextUrl);
    window.dispatchEvent(new Event(SEARCH_EVENT));
  };

  const toggleFullscreen = async (): Promise<void> => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Browser may block fullscreen outside user gesture
    }
  };

  const qs = searchParams.toString();
  const iframeSrc = `${assetUrl("game/index.html")}${qs ? `?${qs}` : ""}`;
  const hideChrome = gameState === "play";

  return (
    <main ref={containerRef} className="play-shell">
      <iframe
        key={iframeSrc}
        ref={iframeRef}
        src={iframeSrc}
        title="Down the Wall — Mountain bike ride down the Great Wall of China"
        className="play-frame"
        allow="fullscreen; pointer-lock; gamepad; autoplay"
        allowFullScreen
        onLoad={() => {
          iframeRef.current?.focus();
        }}
      />

      <nav
        aria-label="Site navigation"
        className={`play-hud${hideChrome ? " play-hud-hidden" : ""}`}
      >
        <Link href="/" className="play-pill play-pill-primary">
          <ArrowLeftIcon />
          <span>Brick by Brick</span>
        </Link>
        <button
          type="button"
          className={`play-pill${botMode ? " play-pill-active" : ""}`}
          onClick={toggleBotMode}
          aria-pressed={botMode}
        >
          {botMode ? "Autopilot: On" : "Autopilot"}
        </button>
        <button
          type="button"
          className={`play-pill${showHelp ? " play-pill-active" : ""}`}
          onClick={() => setShowHelp((prev) => !prev)}
          aria-expanded={showHelp}
        >
          Controls
        </button>
        <button
          type="button"
          className="play-pill"
          onClick={() => void toggleFullscreen()}
          aria-label="Toggle fullscreen"
          title="Toggle fullscreen"
        >
          <ExpandIcon />
        </button>
      </nav>

      {showHelp && !hideChrome ? (
        <div
          className="play-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Game controls"
          onClick={() => setShowHelp(false)}
        >
          <div className="play-modal" onClick={(e) => e.stopPropagation()}>
            <div className="play-modal-head">
              <h2>Down the Wall — Controls</h2>
              <button
                type="button"
                className="play-pill"
                onClick={() => setShowHelp(false)}
              >
                Close
              </button>
            </div>
            <dl className="play-controls-grid">
              {CONTROL_ROWS.map(([keyLabel, action]) => (
                <div key={keyLabel} className="play-control-row">
                  <dt>{keyLabel}</dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
            <p className="play-modal-note">
              A gamepad works too. Click inside the game canvas to lock the
              camera.
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
