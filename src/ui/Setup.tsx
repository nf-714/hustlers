import { useMemo, useState } from "react";
import { INDUSTRIES, INDUSTRY_META, PLAYER_COLORS, STRATEGY_ORDER, type Industry, type StrategyId } from "../engine/data";
import type { SetupPlayer } from "../engine/engine";
import { hashSeed, shuffle } from "../engine/rng";
import { TopBar } from "./TopBar";
import { C, STRATEGY_COPY, playerHex } from "./theme";

export interface GameConfig {
  players: SetupPlayer[];
  seed: string;
}

interface Row {
  key: number;
  name: string;
  color: string;
  isBot: boolean;
  strategy: StrategyId;
  niche: Industry;
}

const DEFAULT_NAMES = ["Tara", "Max", "Zoe", "Leo"];

function dealt(seed: string, n: number): StrategyId[] {
  const [deck] = shuffle([...STRATEGY_ORDER], hashSeed(`${seed}:strategies`));
  return Array.from({ length: n }, (_, i) => deck[i % deck.length]);
}

export function Setup({ initial, onStart, onHowTo }: { initial?: GameConfig; onStart: (c: GameConfig) => void; onHowTo?: () => void }) {
  const [seed, setSeed] = useState(initial?.seed ?? "class-demo-04");
  const [random, setRandom] = useState(!initial);
  const [rows, setRows] = useState<Row[]>(() =>
    initial
      ? initial.players.map((p, i) => ({
          key: i,
          name: p.name,
          color: p.color ?? PLAYER_COLORS[i].id,
          isBot: !!p.isBot,
          strategy: p.strategy ?? "differentiator",
          niche: p.nicheIndustry ?? "media",
        }))
      : DEFAULT_NAMES.map((name, i) => ({
          key: i,
          name,
          color: PLAYER_COLORS[i].id,
          isBot: i > 0,
          strategy: (["differentiator", "cost_leader", "niche", "diversifier"] as StrategyId[])[i],
          niche: "media",
        })),
  );
  const keyRef = useMemo(() => ({ n: 10 }), []);

  const shown = useMemo(() => {
    if (!random) return rows;
    const deal = dealt(seed, rows.length);
    return rows.map((r, i) => ({ ...r, strategy: deal[i] }));
  }, [rows, random, seed]);

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const cycleStrategy = (row: Row) => {
    const i = STRATEGY_ORDER.indexOf(row.strategy);
    // Choosing by hand turns random dealing off, keeping what was dealt.
    if (random) {
      setRandom(false);
      setRows(shown.map((r) => (r.key === row.key ? { ...r, strategy: STRATEGY_ORDER[(i + 1) % 4] } : r)));
    } else update(row.key, { strategy: STRATEGY_ORDER[(i + 1) % 4] });
  };

  const cycleColor = (row: Row) => {
    const taken = new Set(rows.filter((r) => r.key !== row.key).map((r) => r.color));
    const start = PLAYER_COLORS.findIndex((c) => c.id === row.color);
    for (let k = 1; k <= 4; k++) {
      const c = PLAYER_COLORS[(start + k) % 4];
      if (!taken.has(c.id)) return update(row.key, { color: c.id });
    }
  };

  const remove = (key: number) => rows.length > 2 && setRows((rs) => rs.filter((r) => r.key !== key));
  const add = () => {
    if (rows.length >= 4) return;
    const taken = new Set(rows.map((r) => r.color));
    const color = PLAYER_COLORS.find((c) => !taken.has(c.id))!.id;
    const name = DEFAULT_NAMES.find((n) => !rows.some((r) => r.name === n)) ?? `Player ${rows.length + 1}`;
    setRows((rs) => [...rs, { key: keyRef.n++, name, color, isBot: true, strategy: "diversifier", niche: "media" }]);
  };

  const start = () =>
    onStart({
      seed: seed.trim() || "hustle",
      players: shown.map((r, i) => ({
        name: r.name.trim() || `Player ${i + 1}`,
        color: r.color,
        isBot: r.isBot,
        strategy: r.strategy,
        nicheIndustry: r.strategy === "niche" ? r.niche : null,
      })),
    });

  const humans = rows.filter((r) => !r.isBot).length;

  return (
    <div className="screen">
      <TopBar round={1} showProgress={false} />
      <div className="setup">
        <div className="setup-players">
          <div className="mono-label" style={{ color: C.blue, fontSize: 13 }}>
            NEW GAME
          </div>
          <div className="setup-title">Who's playing?</div>
          {shown.map((r, i) => {
            const copy = STRATEGY_COPY[r.strategy];
            return (
              <div className="setup-row" key={r.key} style={{ animationDelay: `${i * 60}ms` }}>
                <button className="pawn-swatch" style={{ background: playerHex(r.color) }} onClick={() => cycleColor(r)} title="Change colour" />
                <input className="name-input" value={r.name} maxLength={14} onChange={(e) => update(r.key, { name: e.target.value })} aria-label={`Player ${i + 1} name`} />
                <img className="strategy-thumb" src={copy.card} alt="" />
                <div className="grow setup-strat">
                  <div className="strat-name">{copy.name}</div>
                  <div className="strat-perk">{copy.perk}</div>
                </div>
                <button className={`seat-toggle${r.isBot ? " bot" : ""}`} onClick={() => update(r.key, { isBot: !r.isBot })} title="Human or bot">
                  {r.isBot ? "BOT" : "HUMAN"}
                </button>
                <div className="setup-right">
                  {r.strategy === "niche" ? (
                    <label className="niche-select">
                      <select value={r.niche} onChange={(e) => update(r.key, { niche: e.target.value as Industry })}>
                        {INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>
                            {INDUSTRY_META[ind].name}
                          </option>
                        ))}
                      </select>
                      <span>▾</span>
                    </label>
                  ) : null}
                  <button className="link-mono" onClick={() => cycleStrategy(r)}>
                    CHANGE
                  </button>
                </div>
                {rows.length > 2 && (
                  <button className="row-remove" onClick={() => remove(r.key)} aria-label={`Remove ${r.name}`}>
                    ×
                  </button>
                )}
              </div>
            );
          })}
          <div className="setup-foot">
            <span>
              {rows.length} of 4 players.{" "}
              {rows.length === 4 ? "Remove one to play with 2 or 3." : ""}
              {humans === 0 ? " All bots: sit back and watch." : humans > 1 ? " Pass and play on one screen." : ""}
            </span>
            {rows.length < 4 && (
              <button className="link-mono" onClick={add}>
                + ADD PLAYER
              </button>
            )}
          </div>
        </div>

        <div className="setup-card">
          <div className="mono-label" style={{ color: "#A9C1FF", fontSize: 13 }}>
            THE GAME
          </div>
          <div className="stats">
            <div>
              <b>12</b>
              <span>rounds</span>
            </div>
            <div>
              <b>$1,500</b>
              <span>each to start</span>
            </div>
            <div>
              <b>~40</b>
              <span>minutes</span>
            </div>
          </div>
          <div className="seed">
            <div className="mono-label" style={{ color: "#A9C1FF" }}>
              SEED (OPTIONAL)
            </div>
            <input value={seed} onChange={(e) => setSeed(e.target.value)} spellCheck={false} aria-label="Seed" />
            <div className="seed-help">Same seed, same dice and cards. Use it to compare strategies across groups.</div>
          </div>
          <button className="toggle-row" onClick={() => setRandom((v) => !v)}>
            <span>
              <b>Deal strategies at random</b>
              <span>{random ? "On: the seed deals one card each" : "Off: each player picks their own"}</span>
            </span>
            <span className={`switch${random ? " on" : ""}`}>
              <i />
            </span>
          </button>
          <div className="grow" />
          <div className="setup-rules">
            Each turn: <b>Roll</b>, <b>act on the space</b>, <b>one boss move</b>. Highest company value after round 12 wins.
          </div>
          {onHowTo && (
            <button className="howto-link" onClick={onHowTo}>
              How to play
            </button>
          )}
          <button className="start-btn" onClick={start} data-hotkey="enter">
            Start game
          </button>
        </div>
      </div>
    </div>
  );
}
