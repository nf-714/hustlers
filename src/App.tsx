import { useEffect, useState, type CSSProperties } from "react";
import { createGame } from "./engine/engine";
import type { GameState } from "./engine/types";
import { GameScreen } from "./ui/GameScreen";
import { HowToPlay } from "./ui/HowToPlay";
import { Setup, type GameConfig } from "./ui/Setup";

interface Stage {
  k: number;
  w: number;
  h: number;
  /** Board width in design px (mobile only): fits the width, but leaves room for the action panel below. */
  bw: number;
  mobile: boolean;
}

/**
 * Desktop: laid out at the design's 1440 × 900 and scaled to fit.
 * Portrait phones and tablets: a tall single-column stage, 480–720 design px
 * wide, that fills the screen exactly; the board scales to that width.
 */
function measure(): Stage {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw < 900 && vh > vw * 1.15) {
    const w = Math.round(Math.max(440, Math.min(720, vw / 1.1)));
    const k = vw / w;
    const h = Math.ceil(vh / k);
    const bw = Math.round(Math.min(w - 24, Math.max(h * 0.5, h - 480)));
    return { k, w, h, bw, mobile: true };
  }
  return { k: Math.min(vw / 1440, vh / 900), w: 1440, h: 900, bw: 788, mobile: false };
}

function useStage() {
  const [st, setSt] = useState(measure);
  useEffect(() => {
    const on = () => setSt(measure());
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return st;
}

export function App() {
  const st = useStage();
  const [howTo, setHowTo] = useState<GameConfig | null>(null);
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [gameKey, setGameKey] = useState(0);

  const start = (c: GameConfig) => {
    setConfig(c);
    setGame(createGame(c.players, c.seed));
    setGameKey((n) => n + 1);
  };

  return (
    <div className="stage-outer">
      <div
        className={`stage${st.mobile ? " m" : ""}`}
        style={
          {
            width: st.w,
            height: st.h,
            transform: `scale(${st.k})`,
            "--bw": `${st.bw}px`,
            "--bs": st.bw / 788,
          } as CSSProperties
        }
      >
        {!game || !config ? (
          <>
            <Setup initial={config ?? undefined} onStart={(c) => setHowTo(c)} onHowTo={() => setHowTo({ players: [], seed: "" })} />
            {howTo && (
              <HowToPlay
                players={howTo.players}
                onClose={() => setHowTo(null)}
                onStart={
                  howTo.players.length
                    ? () => {
                        start(howTo);
                        setHowTo(null);
                      }
                    : undefined
                }
              />
            )}
          </>
        ) : (
          <GameScreen
            key={gameKey}
            initial={game}
            onNewGame={() => setGame(null)}
            onPlayAgain={() => start(config)}
          />
        )}
      </div>
    </div>
  );
}
