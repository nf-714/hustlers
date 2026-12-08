import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BUSINESS_BY_ID, ROUNDS, SPACES } from "../engine/data";
import {
  applyBossMove,
  bossMovesLeft,
  buyLanded,
  chooseNiche,
  clone,
  companyValue,
  currentPlayer,
  roll,
  walkPast,
  type BossMove,
} from "../engine/engine";
import { botBossMove, botNicheChoice, botWantsToBuy } from "../bots/bot";
import type { GameState, LogEntry } from "../engine/types";
import { Board, type Float } from "./Board";
import { walkPath } from "./geometry";
import { FinalScore, LogDrawer, RoundSummaryModal, RulesDrawer, type RoundSummary } from "./Overlays";
import {
  BossPanel,
  BuyPanel,
  CardPanel,
  LandedPanel,
  PlayersTable,
  RentPanel,
  RollPanel,
  RollingPanel,
  TurnHeader,
  TurnLog,
  bossRows,
  pickDefaultRow,
  turnEntries,
  LogLine,
  type BossRow,
} from "./Panel";
import { TopBar } from "./TopBar";
import { money } from "./theme";

interface Props {
  initial: GameState;
  onNewGame: () => void;
  onPlayAgain: () => void;
}

interface RollAnim {
  pid: string;
  pos: number;
  dice: [number, number];
  settled: boolean;
  hop: number;
}

/** `?speed=4` plays four times faster: handy for demos and for testing. */
const SPEED = Math.max(0.25, Number(new URLSearchParams(window.location.search).get("speed")) || 1);
const T = (ms: number) => ms / SPEED;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, T(ms)));
const HOP_MS = 230;
/**
 * Bots play slower than the animations a human triggers, so a class can follow
 * every move: roll, land, decide, act. `?pace=1` restores the quick pace.
 */
const BOT_PACE = Math.max(0.5, Number(new URLSearchParams(window.location.search).get("pace")) || 2.2);
const B = (ms: number) => T(ms * BOT_PACE);

export function GameScreen({ initial, onNewGame, onPlayAgain }: Props) {
  const [s, setS] = useState<GameState>(() => clone(initial));
  const sRef = useRef(s);
  sRef.current = s;

  const history = useRef<GameState[]>([clone(initial)]);
  const [anim, setAnim] = useState<RollAnim | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  const sideRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  const [floats, setFloats] = useState<Float[]>([]);
  const floatId = useRef(1);
  const [cardAck, setCardAck] = useState<number | null>(null);
  const [bossOpen, setBossOpen] = useState(false);
  const [selected, setSelected] = useState<BossRow | null>(null);
  const [summary, setSummary] = useState<RoundSummary | null>(null);
  const [drawer, setDrawer] = useState<"rules" | "log" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [replayIdx, setReplayIdx] = useState<number | null>(null);
  const [showFinal, setShowFinal] = useState(initial.phase === "game_over");

  const roundStartCash = useRef<Record<string, number>>(Object.fromEntries(initial.players.map((p) => [p.id, p.cash])));
  const values = useRef<Record<string, number[]>>(Object.fromEntries(initial.players.map((p) => [p.id, [companyValue(initial, p.id)]])));

  const humans = s.players.filter((p) => !p.isBot);
  const youId = humans.length === 1 ? humans[0].id : null;

  /* ---------------- floats ---------------- */

  const pushFloat = useCallback((space: number, amount: number, text?: string) => {
    const id = floatId.current++;
    setFloats((f) => [...f, { id, space, text: text ?? money(amount, true), tone: amount > 0 ? "gain" : amount < 0 ? "loss" : "info" }]);
    setTimeout(() => alive.current && setFloats((f) => f.filter((x) => x.id !== id)), Math.max(1900, T(1900)));
  }, []);

  const floatsFor = useCallback(
    (prev: GameState, next: GameState, skipStart: boolean) => {
      const fresh = next.log.filter((e) => e.id >= prev.logCounter);
      for (const e of fresh) {
        if (!e.amount || e.kind === "market") continue;
        const p = next.players.find((x) => x.id === e.playerId);
        if (!p) continue;
        if (e.text.includes("START")) {
          if (!skipStart) pushFloat(0, e.amount);
          continue;
        }
        if (e.text.startsWith("Diversifier")) {
          pushFloat(0, e.amount);
          continue;
        }
        const biz = Object.keys(BUSINESS_BY_ID).find((id) => e.text.includes(BUSINESS_BY_ID[id].name));
        const space = (e.kind === "buy" || e.kind === "boss") && biz ? SPACES.findIndex((sp) => sp.business === biz) : p.position;
        pushFloat(space, e.amount);
      }
    },
    [pushFloat],
  );

  /* ---------------- commit ---------------- */

  const commit = useCallback(
    (next: GameState, opts: { skipStartFloat?: boolean } = {}) => {
      const prev = sRef.current;
      history.current.push(clone(next));
      floatsFor(prev, next, !!opts.skipStartFloat);

      const roundEnded = next.round !== prev.round || (next.phase === "game_over" && prev.phase !== "game_over");
      if (roundEnded) {
        for (const p of next.players) values.current[p.id].push(companyValue(next, p.id));
        if (next.phase === "game_over") {
          setTimeout(() => alive.current && setShowFinal(true), T(900));
        } else {
          setSummary(buildSummary(prev, next, roundStartCash.current));
        }
        roundStartCash.current = Object.fromEntries(next.players.map((p) => [p.id, p.cash]));
      }
      if (next.currentPlayerId !== prev.currentPlayerId || next.phase === "waiting_roll") {
        setBossOpen(false);
        setSelected(null);
      }
      sRef.current = next;
      setS(next);
    },
    [floatsFor],
  );

  const act = useCallback(
    (fn: (d: GameState) => { ok: boolean; error?: string }) => {
      const next = clone(sRef.current);
      const res = fn(next);
      if (!res.ok) {
        setToast(res.error ?? "Not allowed.");
        return false;
      }
      commit(next);
      return true;
    },
    [commit],
  );

  /* ---------------- rolling ---------------- */

  const doRoll = useCallback(async () => {
    if (busy.current) return;
    const prev = sRef.current;
    if (prev.phase !== "waiting_roll" || prev.pending) return;
    const next = clone(prev);
    const res = roll(next);
    if (!res.ok) return setToast(res.error);
    const p = currentPlayer(prev);
    if (!next.lastRoll) {
      setToast(`${p.name} sits this turn out in Burnout.`);
      commit(next);
      return;
    }
    busy.current = true;
    const r = next.lastRoll;
    // Bots walk a touch slower so the class can count the spaces.
    const hop = p.isBot ? HOP_MS * Math.min(1.6, BOT_PACE) : HOP_MS;
    const rand = () => 1 + Math.floor(Math.random() * 6);

    // 1. Dice tumble
    setAnim({ pid: p.id, pos: r.from, dice: [rand(), rand()], settled: false, hop: 0 });
    for (let k = 0; k < 8; k++) {
      await wait(70);
      if (!alive.current) return;
      setAnim((a) => a && { ...a, dice: [rand(), rand()] });
    }
    setAnim((a) => a && { ...a, dice: [r.a, r.b], settled: true });
    await wait(p.isBot ? 700 : 380);

    // 2. Walk the pawn space by space
    const path = walkPath(r.from, r.total);
    for (let k = 0; k < path.length; k++) {
      if (!alive.current) return;
      setAnim((a) => a && { ...a, pos: path[k], hop: k + 1 });
      if (path[k] === 0) pushFloat(0, 200, "+$200");
      await wait(hop);
    }
    await wait(160);

    // 3. Audit sends the pawn across the board
    const landedOn = next.players.find((x) => x.id === p.id)!.position;
    if (landedOn !== r.to) {
      commit(next, { skipStartFloat: true });
      await wait(500);
      setAnim((a) => a && { ...a, pos: landedOn, hop: a.hop + 1 });
      await wait(450);
      setAnim(null);
      busy.current = false;
      return;
    }

    commit(next, { skipStartFloat: true });
    setAnim(null);
    busy.current = false;
  }, [commit, pushFloat]);

  /* ---------------- derived state ---------------- */

  const view = replayIdx !== null ? history.current[replayIdx] : s;
  const cp = currentPlayer(view);
  const cardKey = useMemo(() => {
    if (!s.lastCard) return null;
    const e = [...s.log].reverse().find((x) => x.kind === "card");
    return e?.id ?? null;
  }, [s.lastCard, s.log]);
  const cardPending = !!s.lastCard && cardKey !== null && cardAck !== cardKey;
  const rentEntry: LogEntry | undefined = useMemo(
    () => (s.phase === "boss_move" ? turnEntries(s).find((e) => e.kind === "rent" && e.playerId === s.currentPlayerId) : undefined),
    [s],
  );

  // On phones the panel list scrolls under the board: bring the action back into view when the turn moves on.
  const panelKey = `${cp.id}|${view.phase}|${cp.buyOffer ?? ""}|${bossOpen}|${cardPending}`;
  useEffect(() => {
    sideRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [panelKey]);

  const blocked = !!anim || !!summary || replayIdx !== null || showFinal;
  const humanTurn = !cp.isBot && view.phase !== "game_over";
  const canAct = humanTurn && !blocked;

  /* ---------------- human actions ---------------- */

  const onBuy = () => act((d) => buyLanded(d)) && setBossOpen(true);
  const onSkip = () => act((d) => walkPast(d)) && setBossOpen(true);
  const openBoss = () => {
    setBossOpen(true);
    setSelected(pickDefaultRow(bossRows(s)));
  };
  const endTurn = () => act((d) => applyBossMove(d, { kind: "pass" }));
  const confirmBoss = (row: BossRow, note?: string) => {
    if (!row.move) return;
    const move: BossMove = row.move.kind === "deal" ? { kind: "deal", note: note?.trim() || undefined } : row.move;
    const ok = act((d) => applyBossMove(d, move));
    if (ok) setSelected(null);
  };

  /* ---------------- bots ---------------- */

  useEffect(() => {
    if (blocked || s.phase === "game_over") return;
    if (s.pending?.kind === "niche") {
      const pid = s.pending.playerId;
      const bot = s.players.find((p) => p.id === pid)?.isBot;
      if (!bot) return;
      const id = setTimeout(() => act((d) => chooseNiche(d, botNicheChoice(d, pid))), B(500));
      return () => clearTimeout(id);
    }
    const p = currentPlayer(s);
    if (!p.isBot) return;

    let id: ReturnType<typeof setTimeout>;
    if (s.phase === "waiting_roll") {
      id = setTimeout(() => void doRoll(), B(750));
    } else if (cardPending) {
      id = setTimeout(() => setCardAck(cardKey), B(1900));
    } else if (p.buyOffer) {
      id = setTimeout(() => (botWantsToBuy(s) ? onBuy() : onSkip()), B(1100));
    } else if (s.phase === "boss_move") {
      if (bossOpen && selected?.move) {
        id = setTimeout(() => confirmBoss(selected), B(1100));
      } else {
        const move = bossMovesLeft(s) > 0 ? botBossMove(s) : ({ kind: "pass" } as BossMove);
        if (move.kind === "pass") {
          id = setTimeout(endTurn, B(rentEntry ? 1500 : 900));
        } else {
          const row = Object.values(bossRows(s))
            .flat()
            .find((r) => r.move && JSON.stringify(r.move) === JSON.stringify(move));
          id = setTimeout(() => {
            if (row) {
              setBossOpen(true);
              setSelected(row);
            } else act((d) => applyBossMove(d, move));
          }, B(rentEntry ? 1400 : 800));
        }
      }
    }
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, blocked, cardPending, bossOpen, selected]);

  // With nobody human at the table, the round summary moves on by itself.
  useEffect(() => {
    if (!summary || s.players.some((p) => !p.isBot)) return;
    const id = setTimeout(() => setSummary(null), T(3200));
    return () => clearTimeout(id);
  }, [summary, s.players]);

  /* ---------------- keyboard ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "Space" && canAct && s.phase === "waiting_roll") {
        e.preventDefault();
        void doRoll();
      } else if (e.key === "Enter") {
        const btn = document.querySelector<HTMLButtonElement>('[data-hotkey="enter"]:not(:disabled)');
        if (btn) {
          e.preventDefault();
          btn.click();
        }
      } else if (e.key === "Escape") setDrawer(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canAct, s.phase, doRoll]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  /* ---------------- render ---------------- */

  if (showFinal && replayIdx === null) {
    return (
      <div className="screen">
        <TopBar round={ROUNDS} done onRules={() => setDrawer("rules")} onLog={() => setDrawer("log")} />
        <FinalScore
          s={s}
          values={values.current}
          onPlayAgain={onPlayAgain}
          onNewGame={onNewGame}
          onReplay={() => setReplayIdx(0)}
        />
        {drawer === "rules" && <RulesDrawer onClose={() => setDrawer(null)} />}
        {drawer === "log" && <LogDrawer s={s} onClose={() => setDrawer(null)} />}
      </div>
    );
  }

  const pawnPos: Record<string, number> = {};
  for (const p of view.players) pawnPos[p.id] = anim && anim.pid === p.id ? anim.pos : p.position;
  const landed =
    replayIdx === null && !anim && s.phase === "boss_move" && s.lastRoll && s.lastRoll.total > 0 && !bossOpen ? s.lastRoll.to : null;
  const target = replayIdx === null && bossOpen && selected?.space != null && selected.preview ? { space: selected.space, label: selected.preview } : null;
  const reveal = replayIdx === null && cardPending && !anim ? s.lastCard : null;

  const botStatus = (() => {
    const n = cp.name;
    if (anim) return anim.settled ? `${n} moves ${anim.dice[0] + anim.dice[1]} spaces` : `${n} is rolling`;
    if (s.phase === "waiting_roll") return cp.skipTurns > 0 ? `${n} sits out in Burnout` : `${n} is about to roll`;
    if (cardPending) return `${n} reads the card`;
    if (cp.buyOffer) return `${n} is deciding whether to buy`;
    if (bossOpen && selected) return `${n} picks: ${selected.action}`;
    if (rentEntry) return `${n} pays rent, then thinks`;
    return `${n} is choosing a boss move`;
  })();

  let panel: React.ReactNode;
  if (replayIdx !== null) {
    panel = (
      <ReplayPanel
        s={view}
        idx={replayIdx}
        total={history.current.length}
        onSeek={setReplayIdx}
        onExit={() => setReplayIdx(null)}
      />
    );
  } else if (anim) {
    panel = <RollingPanel s={s} dice={anim.dice} settled={anim.settled} />;
  } else if (s.phase === "waiting_roll") {
    panel = <RollPanel s={s} onRoll={() => void doRoll()} disabled={!canAct || !!s.pending} />;
  } else if (cardPending) {
    panel = <CardPanel s={s} onConfirm={() => setCardAck(cardKey)} disabled={!canAct} />;
  } else if (cp.buyOffer) {
    panel = <BuyPanel s={s} onBuy={onBuy} onSkip={onSkip} disabled={!canAct} />;
  } else if (bossOpen) {
    panel = <BossPanel s={s} selected={selected} onSelect={setSelected} onConfirm={confirmBoss} onPass={endTurn} disabled={!canAct} />;
  } else if (rentEntry) {
    panel = <RentPanel s={s} entry={rentEntry} onBoss={openBoss} onEnd={endTurn} disabled={!canAct} />;
  } else {
    panel = <LandedPanel s={s} onBoss={openBoss} onEnd={endTurn} disabled={!canAct} />;
  }

  return (
    <div className="screen">
      <TopBar round={Math.min(view.round, ROUNDS)} onRules={() => setDrawer("rules")} onLog={() => setDrawer("log")} />
      <div className="game-body">
        <Board
          s={view}
          pawnPos={pawnPos}
          movingId={anim?.pid ?? null}
          hopKey={anim?.hop ?? 0}
          landed={landed}
          floats={replayIdx === null ? floats : []}
          target={target}
          reveal={reveal}
        />
        <div className="side" ref={sideRef}>
          <TurnHeader s={view} youId={youId} />
          <div className={`action-wrap${cp.isBot && replayIdx === null ? " bot-driven" : ""}`}>
            {panel}
            {cp.isBot && replayIdx === null && view.phase !== "game_over" && (
              <div className="bot-caption" key={botStatus}>
                <i />
                {botStatus}
              </div>
            )}
          </div>
          <PlayersTable s={view} />
          {!bossOpen && <TurnLog s={view} />}
        </div>
      </div>

      {summary && (
        <RoundSummaryModal
          summary={summary}
          s={s}
          onStart={() => setSummary(null)}
        />
      )}
      {drawer === "rules" && <RulesDrawer onClose={() => setDrawer(null)} onNewGame={onNewGame} />}
      {drawer === "log" && <LogDrawer s={s} onClose={() => setDrawer(null)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ReplayPanel({ s, idx, total, onSeek, onExit }: { s: GameState; idx: number; total: number; onSeek: (i: number) => void; onExit: () => void }) {
  const last = [...s.log].reverse().find((e) => e.kind !== "info") ?? s.log[s.log.length - 1];
  return (
    <div className="action" key="replay">
      <div className="mono-label">REPLAY · STEP {idx + 1} OF {total} · ROUND {Math.min(s.round, ROUNDS)}</div>
      <div className="action-title" style={{ fontSize: 22, lineHeight: "28px" }}>
        {last ? <LogLine s={s} e={last} /> : "Game start."}
      </div>
      <div className="grow" />
      <input type="range" min={0} max={total - 1} value={idx} onChange={(e) => onSeek(+e.target.value)} className="scrub" />
      <div className="btn-row">
        <button className="btn btn-ghost" style={{ flex: "none", width: 64 }} onClick={() => onSeek(Math.max(0, idx - 1))}>
          ←
        </button>
        <button className="btn btn-ghost" style={{ flex: "none", width: 64 }} onClick={() => onSeek(Math.min(total - 1, idx + 1))}>
          →
        </button>
        <button className="btn btn-dark" onClick={onExit}>
          Back to results
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function buildSummary(prev: GameState, next: GameState, startCash: Record<string, number>): RoundSummary {
  const round = prev.round;
  const rows = next.players.map((p) => {
    const marketNow = next.log.filter((e) => e.round === next.round && e.playerId === p.id && e.kind === "market");
    const endCash = p.cash - marketNow.reduce((n, e) => n + (e.amount ?? 0), 0);
    const delta = endCash - (startCash[p.id] ?? endCash);
    const entries = next.log.filter((e) => e.round === round);
    return { id: p.id, delta, cash: endCash, story: storyFor(next, entries, p.id) };
  });
  const best = [...rows].sort((a, b) => b.delta - a.delta)[0];
  return {
    round,
    rows: rows.sort((a, b) => b.delta - a.delta),
    bestId: best.id,
    charges: next.log.filter((e) => e.round === next.round && e.kind === "market" && e.playerId),
  };
}

function storyFor(s: GameState, entries: LogEntry[], pid: string): string {
  const p = s.players.find((x) => x.id === pid)!;
  const bits: string[] = [];
  const add = (t: string) => !bits.includes(t) && bits.push(t);
  for (const e of entries) {
    if (e.playerId === pid) {
      let m: RegExpMatchArray | null;
      if ((m = e.text.match(/buys (.+?) for/))) add(`bought ${m[1]}`);
      else if (e.text.includes("hires Staff")) add("hired Staff");
      else if (e.text.includes("opens a Branch")) add("opened a Branch");
      else if ((m = e.text.match(/takes over (.+?) from/))) add(`took over ${m[1]}`);
      else if (e.text.includes("borrows")) add("took a loan");
      else if (e.text.includes("repays")) add("repaid a loan");
      else if ((m = e.text.match(/sells (.+?) back/))) add(`sold ${m[1]}`);
      else if (e.kind === "rent" && (m = e.text.match(/pays (\S+) \$/))) add(`paid ${m[1]} rent`);
      else if (e.kind === "card" && (m = e.text.match(/— (.+?):/))) add(`drew ${m[1]}`);
      else if (e.kind === "fee") add(`paid ${e.text.split(":")[0]}`);
      else if (e.kind === "skip") add("sat out in Burnout");
      else if (e.text.includes("passes START") || e.text.includes("lands on START")) add("passed START");
      else if (e.text.startsWith("Audit")) add("got audited");
    } else if (e.kind === "rent" && e.text.includes(`pays ${p.name} `)) add("got rent");
  }
  return bits.slice(0, 3).join(", ") || "kept their cash";
}
