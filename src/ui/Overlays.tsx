import { useMemo } from "react";
import { MARKET_BY_ID, ROUNDS } from "../engine/data";
import { currentPlayer, scoreBreakdown } from "../engine/engine";
import type { GameState, LogEntry } from "../engine/types";
import { MarketCard } from "./Cards";
import { LogLine } from "./Panel";
import { C, money, playerHex, playerTint, strategyShort } from "./theme";

/* ------------------------------------------------------------------ */
/* End of round                                                        */
/* ------------------------------------------------------------------ */

export interface RoundSummary {
  round: number;
  bestId: string;
  rows: { id: string; delta: number; cash: number; story: string }[];
  charges: LogEntry[];
}

export function RoundSummaryModal({ summary, s, onStart }: { summary: RoundSummary; s: GameState; onStart: () => void }) {
  const best = s.players.find((p) => p.id === summary.bestId)!;
  const first = currentPlayer(s);
  const now = MARKET_BY_ID[s.now];
  const next = MARKET_BY_ID[s.next];
  return (
    <div className="overlay">
      <div className="summary">
        <div className="summary-head">
          <div className="mono-label" style={{ color: C.blue }}>
            ROUND {summary.round} OF {ROUNDS} COMPLETE
          </div>
          <div className="summary-title">{best.name} had the best round.</div>
        </div>
        <div className="summary-rows">
          {summary.rows.map((r, i) => {
            const p = s.players.find((x) => x.id === r.id)!;
            return (
              <div key={r.id} className="summary-row" style={{ animationDelay: `${120 + i * 70}ms` }}>
                <span className="dot" style={{ background: playerHex(p.color), width: 22, height: 22 }} />
                <span className="grow">
                  <b>{p.name}</b> · {r.story}
                </span>
                <span className="mono strong" style={{ width: 90, textAlign: "right", color: r.delta >= 0 ? C.gain : C.loss }}>
                  {money(r.delta, true)}
                </span>
                <span className="mono" style={{ width: 90, textAlign: "right", color: C.muted }}>
                  {money(r.cash)}
                </span>
              </div>
            );
          })}
        </div>
        <div className="market-shift">
          <div className="shift-card">
            <MarketCard id={s.now} width={86} rounded={6} />
          </div>
          <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="mono-label" style={{ color: C.blue }}>
              ROUND {s.round} · NOW
            </div>
            <div className="shift-text">
              <b>{now.name}.</b> {now.text}
            </div>
            {summary.charges.length > 0 && (
              <div className="shift-charges">
                {summary.charges.map((e) => (
                  <span key={e.id}>
                    {s.players.find((p) => p.id === e.playerId)?.name} {money(e.amount ?? 0, true)}
                  </span>
                ))}
              </div>
            )}
            <div className="mono-label" style={{ paddingTop: 6 }}>
              NEW NEXT
            </div>
            <div className="shift-text" style={{ color: C.muted }}>
              <b>{next.name}.</b> {next.text}
            </div>
          </div>
          <div className="shift-card tilt">
            <MarketCard id={s.next} width={86} rounded={6} />
          </div>
        </div>
        <button className="btn btn-primary" style={{ height: 52, fontSize: 17 }} onClick={onStart} data-hotkey="enter" autoFocus>
          Start round {s.round} · {first.name} rolls first
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Final score                                                         */
/* ------------------------------------------------------------------ */

export function FinalScore({
  s,
  values,
  onPlayAgain,
  onNewGame,
  onReplay,
}: {
  s: GameState;
  values: Record<string, number[]>;
  onPlayAgain: () => void;
  onNewGame: () => void;
  onReplay: () => void;
}) {
  const ranked = useMemo(
    () => s.players.map((p) => scoreBreakdown(s, p.id)).sort((a, b) => b.value - a.value),
    [s],
  );
  const winner = ranked[0];
  const runner = ranked[1];
  const tie = s.winnerIds.length > 1;

  const story = (() => {
    const w = winner.player;
    const staff = winner.owned.reduce((n, b) => n + b.staff + (b.branch ? 1 : 0), 0);
    const wDesc = `${winner.businessCount} business${winner.businessCount === 1 ? "" : "es"}${staff ? ` with ${staff} upgrade${staff === 1 ? "" : "s"}` : ""}`;
    const rStaff = runner?.owned.reduce((n, b) => n + b.staff, 0) ?? 0;
    const rDesc = runner ? `${runner.player.name}'s ${runner.businessCount} business${runner.businessCount === 1 ? "" : "es"}${rStaff ? "" : " with none"}` : "the table";
    return `${w.name}'s ${wDesc} beat ${rDesc}. Company value counts what you built, not what you hold.`;
  })();

  const exportLog = () => {
    const blob = new Blob([JSON.stringify({ seed: s.seed, players: s.players, log: s.log }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hustle-${s.seed}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="final">
      <div className="final-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="mono-label" style={{ color: C.blue, fontSize: 13 }}>
            GAME OVER · AFTER {ROUNDS} ROUNDS
          </div>
          <div className="final-title">{tie ? `${s.winnerIds.map((id) => s.players.find((p) => p.id === id)!.name).join(" and ")} tie.` : `${winner.player.name} wins.`}</div>
        </div>
        <div className="final-story">{story}</div>
      </div>

      <div className="score-table">
        <div className="score-row head">
          <span style={{ width: 32 }} />
          <span className="grow">PLAYER</span>
          <span className="num" style={{ width: 120 }}>CASH</span>
          <span className="num" style={{ width: 130 }}>BUSINESSES</span>
          <span className="num" style={{ width: 120 }}>UPGRADES</span>
          <span className="num" style={{ width: 110 }}>LOANS</span>
          <span style={{ width: 160 }}>COMPANY VALUE</span>
        </div>
        {ranked.map((r, i) => {
          const first = i === 0;
          return (
            <div
              key={r.player.id}
              className={`score-row${first ? " first" : ""}`}
              style={{ background: first ? playerTint(r.player.color) : undefined, animationDelay: `${i * 90}ms` }}
            >
              <span className="rank" style={{ color: first ? playerHex(r.player.color) : C.faint }}>
                {i + 1}
              </span>
              <span className="grow score-name">
                <span className="dot" style={{ background: playerHex(r.player.color), width: 28, height: 28 }} />
                <span>
                  {r.player.name}{" "}
                  <span className="pstrat">
                    · {strategyShort(r.player)} · {r.businessCount} business{r.businessCount === 1 ? "" : "es"}
                  </span>
                </span>
              </span>
              <span className="mono num" style={{ width: 120 }}>
                {money(r.cash)}
              </span>
              <span className="mono num" style={{ width: 130, color: r.businesses ? C.ink : C.faint }}>
                {money(r.businesses)}
              </span>
              <span className="mono num" style={{ width: 120, color: r.upgrades ? C.ink : C.faint }}>
                {money(r.upgrades)}
              </span>
              <span className="mono num" style={{ width: 110, color: r.loans ? C.loss : C.faint }}>
                {r.loans ? `−${money(r.loans)}` : "$0"}
              </span>
              <span className="value" style={{ width: 160, color: first ? playerHex(r.player.color) : C.ink, fontSize: first ? 30 : 26 }}>
                {money(r.value)}
              </span>
            </div>
          );
        })}
      </div>

      <ValueChart s={s} values={values} />

      <div className="final-actions">
        <button className="btn btn-primary big" onClick={onPlayAgain}>
          Play again with the same seed
        </button>
        <button className="btn btn-ghost big" onClick={onNewGame}>
          New game
        </button>
        <button className="btn btn-ghost big" onClick={onReplay}>
          Replay turn by turn
        </button>
        <span className="grow" />
        <button className="link-mono" onClick={exportLog}>
          EXPORT LOG (JSON)
        </button>
      </div>
    </div>
  );
}

function ValueChart({ s, values }: { s: GameState; values: Record<string, number[]> }) {
  const W = 1312;
  const H = 150;
  const x0 = 20;
  const x1 = 1212;
  const all = Object.values(values).flat();
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = Math.max(1, max - min);
  const n = Math.max(...Object.values(values).map((v) => v.length));
  const xs = (i: number) => x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
  const ys = (v: number) => 128 - ((v - min) / span) * 108;

  const winnerId = s.winnerIds[0];
  const caption = (() => {
    const w = values[winnerId];
    if (!w) return "";
    const ranks = w.map((_, i) => 1 + s.players.filter((p) => (values[p.id][i] ?? 0) > w[i]).length);
    const firstFrom = ranks.findIndex((_r, i) => ranks.slice(i).every((x) => x === 1));
    const name = s.players.find((p) => p.id === winnerId)!.name;
    if (firstFrom <= 1) return `${name.toUpperCase()} LED FROM THE START`;
    return `${name.toUpperCase()} WAS ${["FIRST", "SECOND", "THIRD", "FOURTH"][ranks[firstFrom - 1] - 1]} AFTER ROUND ${firstFrom - 1}, FIRST FROM ROUND ${firstFrom}`;
  })();

  const order = [...s.players].sort((a, b) => (a.id === winnerId ? 1 : 0) - (b.id === winnerId ? 1 : 0));

  return (
    <div className="chart">
      <div className="chart-head">
        <div className="mono-label">COMPANY VALUE BY ROUND{caption ? ` · ${caption}` : ""}</div>
        <div className="legend">
          {s.players.map((p) => {
            const v = values[p.id];
            return (
              <span key={p.id} className="legend-item" style={{ color: playerHex(p.color) }}>
                <i style={{ background: playerHex(p.color) }} />
                {p.name} {money(v[v.length - 1])}
              </span>
            );
          })}
        </div>
      </div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {[30, 63, 97].map((y) => (
          <line key={y} x1={x0} x2={x1} y1={y} y2={y} stroke={C.line} />
        ))}
        {order.map((p) => {
          const pts = values[p.id].map((v, i) => `${xs(i)},${ys(v)}`).join(" ");
          const win = p.id === winnerId;
          return (
            <polyline
              key={p.id}
              className="chart-line"
              points={pts}
              fill="none"
              stroke={playerHex(p.color)}
              strokeWidth={win ? 3.5 : 2}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
            />
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Drawers                                                             */
/* ------------------------------------------------------------------ */

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="overlay drawer-overlay" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div className="mono-label">{title}</div>
          <button className="chip-btn" onClick={onClose}>
            CLOSE
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}

export function LogDrawer({ s, onClose }: { s: GameState; onClose: () => void }) {
  const byRound = new Map<number, LogEntry[]>();
  for (const e of s.log) byRound.set(e.round, [...(byRound.get(e.round) ?? []), e]);
  return (
    <Drawer title="GAME LOG" onClose={onClose}>
      {[...byRound.entries()].reverse().map(([r, entries]) => (
        <div key={r} className="log-round">
          <div className="mono-label" style={{ color: C.blue }}>
            ROUND {Math.min(r, ROUNDS)}
          </div>
          {[...entries].reverse().map((e) => (
            <div key={e.id} className="log-row">
              <LogLine s={s} e={e} full />
              {e.amount ? <span className={`mono ${e.amount > 0 ? "pos" : "neg"}`}>{money(e.amount, true)}</span> : null}
            </div>
          ))}
        </div>
      ))}
    </Drawer>
  );
}

export function RulesDrawer({ onClose, onNewGame }: { onClose: () => void; onNewGame?: () => void }) {
  return (
    <Drawer title="QUICK RULES" onClose={onClose}>
      <div className="rules">
        <h3>Build the most valuable company in 12 rounds.</h3>
        <p>
          Everyone starts with <b>$1,500</b>. Each turn: <b>roll</b>, <b>act on the space</b>, then make <b>one boss move</b>.
        </p>
        <h4>The board</h4>
        <ul>
          <li>Land on an unowned business: buy it, or skip.</li>
          <li>Land on a rival's business: pay rent from their card. Staff, market cards and strategies change it.</li>
          <li>Pass START: collect $200.</li>
          <li>Lucky and Plot Twist: flip a card and do what it says.</li>
          <li>Office Rent $100, Tax $150. Audit sends you to Burnout and you skip a turn.</li>
          <li>Co-working: two boss moves this turn.</li>
        </ul>
        <h4>Boss moves</h4>
        <ul>
          <li>
            <b>Upgrade</b>: hire Staff once you own two businesses in an industry. Three Staff unlock a Branch.
          </li>
          <li>
            <b>Takeover</b>: once a game, buy a rival's unstaffed business in your industry at double price.
          </li>
          <li>
            <b>Loan</b>: get $300, owe $400. Two at most.
          </li>
          <li>
            <b>Deal</b>: agree a trade out loud and log it.
          </li>
        </ul>
        <h4>Market</h4>
        <p>NOW is in play this round. NEXT warns you what's coming. At the end of every round NEXT slides into NOW.</p>
        <h4>Winning</h4>
        <p>Company value = cash + business prices + upgrade spend − $400 per unpaid loan.</p>
        {onNewGame && (
          <button className="btn btn-ghost" style={{ marginTop: 24 }} onClick={onNewGame}>
            Quit to a new game
          </button>
        )}
      </div>
    </Drawer>
  );
}
