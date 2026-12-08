import { useEffect, useRef, useState, type ReactNode } from "react";
import { BUSINESS_BY_ID, INDUSTRY_META, LOAN_PRINCIPAL, LOAN_REPAY, MARKET_BY_ID, MAX_LOANS, SPACES } from "../engine/data";
import {
  bossMovesLeft,
  bossOptions,
  businessesInIndustry,
  companyValue,
  currentPlayer,
  priceFor,
  rentBreakdown,
  type BossMove,
  type BossOption,
} from "../engine/engine";
import type { GameState, LogEntry, Player } from "../engine/types";
import { BusinessCard } from "./Cards";
import { C, STRATEGY_COPY, money, playerHex, playerTint, strategyShort } from "./theme";

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

/** Tweens a number so cash changes count up / down instead of jumping. */
export function AnimatedMoney({ value, duration = 650 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = value;
    if (a === b) return;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(a + (b - a) * e);
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{money(shown)}</>;
}

export function Die({ value, rolling, size = 32 }: { value: number | null; rolling?: boolean; size?: number }) {
  return (
    <div className={`die${rolling ? " rolling" : ""}`} style={{ width: size, height: size, lineHeight: `${size - 4}px`, fontSize: size * 0.5 }}>
      {value ?? ""}
    </div>
  );
}

function Btn({
  children,
  kind = "primary",
  onClick,
  disabled,
  style,
  hotkey,
}: {
  children: ReactNode;
  kind?: "primary" | "dark" | "ghost";
  onClick?: () => void;
  disabled?: boolean;
  style?: React.CSSProperties;
  hotkey?: string;
}) {
  return (
    <button className={`btn btn-${kind}`} onClick={onClick} disabled={disabled} style={style} data-hotkey={hotkey}>
      {children}
    </button>
  );
}

/** Log entries since the current player's last roll (i.e. this turn). */
export function turnEntries(s: GameState): LogEntry[] {
  const p = currentPlayer(s);
  let i = s.log.length - 1;
  while (i >= 0 && !(s.log[i].kind === "roll" && s.log[i].playerId === p.id)) i--;
  return i < 0 ? [] : s.log.slice(i);
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

export function TurnHeader({ s, youId }: { s: GameState; youId: string | null }) {
  const p = currentPlayer(s);
  const color = playerHex(p.color);
  const you = youId === p.id;
  return (
    <div className="turn-head">
      <div className="turn-avatar" style={{ background: color }} key={p.id}>
        {p.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="turn-who" key={`w-${p.id}`}>
        <div className="mono-label" style={{ color: you ? C.blue : color }}>
          {you ? "YOUR TURN" : `${p.name.toUpperCase()}'S TURN`}
          {p.isBot && <span className="bot-tag">BOT</span>}
        </div>
        <div className="turn-name">{p.name}</div>
        <div className="turn-perk">
          {strategyShort(p)} · {STRATEGY_COPY[p.strategy].perk}
        </div>
      </div>
      <div className="turn-cash">
        <div className="mono-label">CASH</div>
        <div className="turn-cash-value">
          <AnimatedMoney value={p.cash} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Action area variants                                                */
/* ------------------------------------------------------------------ */

function MarketLines({ s }: { s: GameState }) {
  const now = MARKET_BY_ID[s.now];
  const next = MARKET_BY_ID[s.next];
  return (
    <div className="market-lines">
      <div className="mk-row">
        <div className="mk-tag" style={{ color: C.blue }}>
          NOW
        </div>
        <div className="mk-text">
          <b>{now.name}.</b> {now.text}
        </div>
      </div>
      <div className="mk-row next">
        <div className="mk-tag">NEXT</div>
        <div className="mk-text">
          <b>{next.name}.</b> {next.text}
        </div>
      </div>
    </div>
  );
}

export function RollPanel({ s, onRoll, disabled }: { s: GameState; onRoll: () => void; disabled: boolean }) {
  const p = currentPlayer(s);
  const skipping = p.skipTurns > 0;
  return (
    <div className="action" key="roll">
      <MarketLines s={s} />
      <button className="roll-btn" onClick={onRoll} disabled={disabled}>
        {!skipping && (
          <span className="roll-dice">
            <span className="roll-die" />
            <span className="roll-die" />
          </span>
        )}
        <span>{skipping ? "Sit out this turn" : "Roll the dice"}</span>
      </button>
      <div className="action-hint">
        {skipping
          ? `${p.name} is in Burnout and skips this turn.`
          : p.isBot
            ? `${p.name} is a bot and rolls on their own.`
            : "Space bar also rolls. Buying and boss moves unlock after you land."}
      </div>
    </div>
  );
}

export function RollingPanel({ s, dice, settled }: { s: GameState; dice: [number, number]; settled: boolean }) {
  return (
    <div className="action" key="rolling">
      <MarketLines s={s} />
      <div className="roll-btn rolling">
        <span className="roll-dice">
          <Die value={dice[0]} rolling={!settled} size={44} />
          <Die value={dice[1]} rolling={!settled} size={44} />
        </span>
        <span>{settled ? `${dice[0] + dice[1]} — moving` : "Rolling…"}</span>
      </div>
      <div className="action-hint">Watch the pawn. The space resolves when it lands.</div>
    </div>
  );
}

function RollLine({ s }: { s: GameState }) {
  const r = s.lastRoll;
  if (!r || r.total === 0) return null;
  return (
    <div className="roll-line">
      <Die value={r.a} />
      <Die value={r.b} />
      <span className="mono-small">
        = {r.total}
        {r.passedStart ? " · PASSED START +$200" : ""}
      </span>
    </div>
  );
}

export function BuyPanel({ s, onBuy, onSkip, disabled }: { s: GameState; onBuy: () => void; onSkip: () => void; disabled: boolean }) {
  const p = currentPlayer(s);
  const id = p.buyOffer!;
  const b = BUSINESS_BY_ID[id];
  const price = priceFor(s, id, p.id);
  const have = businessesInIndustry(s, p.id, b.industry).length;
  const ind = INDUSTRY_META[b.industry].name;
  const unlock =
    have + 1 >= 2
      ? `It gives you ${have + 1} ${ind} businesses, so you can start hiring.`
      : `Own two ${ind} businesses to start hiring Staff.`;
  return (
    <div className="action row" key={`buy-${id}`}>
      <div className="deal-card">
        <BusinessCard id={id} width={178} />
      </div>
      <div className="action-col">
        <RollLine s={s} />
        <div className="action-title">Buy the {b.name}?</div>
        <div className="action-body">
          {money(price)}
          {price !== b.price ? ` (Cost Leader, was ${money(b.price)})` : ""}. Rent {money(b.rent[0])}, or {money(b.rent[1])} with one Staff. {unlock}
        </div>
        <div className="grow" />
        <div className="btn-row">
          <Btn onClick={onBuy} disabled={disabled || p.cash < price} hotkey="enter">
            Buy for {money(price)}
          </Btn>
          <Btn kind="ghost" onClick={onSkip} disabled={disabled} style={{ width: 110, flex: "none" }}>
            Skip
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function CardPanel({ s, onConfirm, disabled }: { s: GameState; onConfirm: () => void; disabled: boolean }) {
  const card = s.lastCard!;
  const lucky = card.deck === "lucky";
  const label = card.delta > 0 ? `Collect ${money(card.delta)}` : card.delta < 0 ? `Pay ${money(-card.delta)}` : "Got it";
  return (
    <div className="action" key={`card-${card.cardId}`}>
      <div className="mono-label">CARD DRAWN · {lucky ? "LUCKY" : "PLOT TWIST"} DECK</div>
      <div className="action-title">
        {card.title}: {card.text.charAt(0).toLowerCase() + card.text.slice(1)}
      </div>
      <div className="action-body">{card.outcome}</div>
      <div className="grow" />
      <div className="btn-row">
        <Btn onClick={onConfirm} disabled={disabled} kind={lucky ? "primary" : "dark"} hotkey="enter">
          {label}
        </Btn>
      </div>
    </div>
  );
}

export function RentPanel({
  s,
  entry,
  onBoss,
  onEnd,
  disabled,
}: {
  s: GameState;
  entry: LogEntry;
  onBoss: () => void;
  onEnd: () => void;
  disabled: boolean;
}) {
  const p = currentPlayer(s);
  const id = SPACES[p.position].business!;
  const b = BUSINESS_BY_ID[id];
  const own = s.owned[id];
  const owner = s.players.find((x) => x.id === own?.owner);
  const paid = -(entry.amount ?? 0);
  const { lines } = rentBreakdown(s, id);
  const rows: { label: string; value: string; muted?: boolean }[] = [];
  let prev = 0;
  lines.forEach((l, i) => {
    if (i === 0) {
      const tier = own?.branch ? "with a Branch" : own && own.staff > 0 ? `with ${own.staff} Staff` : "base rent";
      rows.push({ label: `${b.name} ${tier}`, value: money(l.value) });
    } else if (l.label === "Differentiator" || l.label === "Niche Focus") {
      rows.push({ label: `${owner?.name} is ${l.label === "Niche Focus" ? "Niche Focus" : "a Differentiator"}`, value: `+${money(l.value - prev)}` });
    } else if (l.label.startsWith("Owns all")) {
      rows.push({ label: `${owner?.name} ${l.label.toLowerCase()}`, value: "×2" });
    } else if (l.label === "Recession" || l.label === "Bad Review") {
      rows.push({ label: l.label === "Recession" ? "NOW: Recession" : `${owner?.name} has a Bad Review`, value: "×½" });
    } else {
      rows.push({ label: `NOW: ${l.label}`, value: "×2" });
    }
    prev = l.value;
  });
  if (!lines.some((l) => l.label === MARKET_BY_ID[s.now].name || l.label === "Recession")) {
    rows.splice(1, 0, { label: `NOW: ${MARKET_BY_ID[s.now].name} (no rent change)`, value: "×1", muted: true });
  }
  return (
    <div className="action" key={`rent-${entry.id}`}>
      <div className="rent-head">
        <div className="action-title">
          {p.name} pays {owner?.name} {money(paid)}
        </div>
        <div className="chips">
          <span className="chip loss">
            {p.name.toUpperCase()} −{money(paid)}
          </span>
          <span className="chip gain">
            {owner?.name.toUpperCase()} +{money(paid)}
          </span>
        </div>
      </div>
      <div className="receipt">
        {rows.map((r, i) => (
          <div key={i} className={`receipt-row${r.muted ? " muted" : ""}`}>
            <span>{r.label}</span>
            <span className="mono">{r.value}</span>
          </div>
        ))}
        <div className="receipt-row total">
          <span>Rent paid</span>
          <span className="mono">{money(paid)}</span>
        </div>
      </div>
      <div className="grow" />
      <div className="btn-row">
        <Btn kind="dark" onClick={onBoss} disabled={disabled} hotkey="enter">
          Make a boss move
        </Btn>
        <Btn kind="ghost" onClick={onEnd} disabled={disabled} style={{ width: 130, flex: "none" }}>
          End turn
        </Btn>
      </div>
    </div>
  );
}

const LANDED_TITLE: Record<string, (p: Player) => string> = {
  start: () => "Back at START.",
  burnout: () => "Burnout. Just visiting.",
  coworking: () => "Co-working: two boss moves.",
  audit: (p) => `Audit! ${p.name} goes to Burnout.`,
  office_rent: () => "Office Rent is due.",
  tax: () => "Tax is due.",
  lucky: () => "Lucky card applied.",
  plot_twist: () => "Plot Twist applied.",
};

export function LandedPanel({
  s,
  onBoss,
  onEnd,
  disabled,
}: {
  s: GameState;
  onBoss: () => void;
  onEnd: () => void;
  disabled: boolean;
}) {
  const p = currentPlayer(s);
  const space = SPACES[s.lastRoll?.to ?? p.position];
  const entries = turnEntries(s).filter((e) => e.kind !== "roll");
  let title = LANDED_TITLE[space.type]?.(p) ?? `Landed on ${space.label}.`;
  if (space.type === "business") {
    const own = s.owned[space.business!];
    if (own?.owner === p.id) title = `Your own ${space.label}. No rent.`;
    else if (!own) title = `${space.label} is still for sale.`;
    else title = `Landed on ${space.label}.`;
  }
  return (
    <div className="action" key={`landed-${s.logCounter}`}>
      <RollLine s={s} />
      <div className="action-title">{title}</div>
      <div className="landed-lines">
        {entries.slice(-3).map((e) => (
          <div key={e.id} className="landed-line">
            <span>{stripName(e.text, p.name)}</span>
            {e.amount ? <span className={`mono ${e.amount > 0 ? "pos" : "neg"}`}>{money(e.amount, true)}</span> : null}
          </div>
        ))}
      </div>
      <div className="grow" />
      <div className="btn-row">
        <Btn kind="dark" onClick={onBoss} disabled={disabled} hotkey="enter">
          Make a boss move
        </Btn>
        <Btn kind="ghost" onClick={onEnd} disabled={disabled} style={{ width: 130, flex: "none" }}>
          End turn
        </Btn>
      </div>
    </div>
  );
}

function stripName(text: string, name: string) {
  return text.startsWith(name + " ") ? text.charAt(name.length + 1).toUpperCase() + text.slice(name.length + 2) : text;
}

/* ------------------------------------------------------------------ */
/* Boss moves                                                          */
/* ------------------------------------------------------------------ */

export interface BossRow {
  key: string;
  label: string;
  detail: string;
  price: string;
  priceTone: "blue" | "ink" | "gain" | "muted";
  enabled: boolean;
  move: BossMove | null;
  action: string;
  space: number | null;
  preview: string;
}

/** Turns the engine's option list into the rows shown in the panel. */
export function bossRows(s: GameState): Record<string, BossRow[]> {
  const p = currentPlayer(s);
  const opts = bossOptions(s, p.id);
  const spaceOf = (id?: string) => (id ? SPACES.findIndex((sp) => sp.business === id) : null);
  const out: Record<string, BossRow[]> = { Upgrade: [], Takeover: [], Loan: [], Repay: [], Sell: [], Deal: [] };

  const up = opts.filter((o) => o.kind === "staff" || o.kind === "branch");
  for (const o of up) {
    const b = BUSINESS_BY_ID[o.businessId!];
    const own = s.owned[b.id];
    const from = rentBreakdown(s, b.id).lines[0].value;
    const to = o.kind === "branch" ? b.rent[4] : b.rent[Math.min(3, own.staff + 1)];
    out.Upgrade.push({
      key: o.id,
      label: "Upgrade",
      detail: o.enabled
        ? `${o.kind === "branch" ? "Branch" : "Staff"} at ${b.name}. Rent ${money(from)} → ${money(to)}`
        : `${b.name}: ${o.reason}`,
      price: money(o.cost ?? 0),
      priceTone: "blue",
      enabled: o.enabled,
      move: { kind: o.kind as "staff" | "branch", businessId: b.id },
      action: `${o.kind === "branch" ? "Open a Branch" : "Hire Staff"} for ${money(o.cost ?? 0)}`,
      space: spaceOf(b.id),
      preview: o.kind === "branch" ? "+B" : "+1 S",
    });
  }
  const tk = opts.filter((o) => o.kind === "takeover");
  for (const o of tk) {
    const b = BUSINESS_BY_ID[o.businessId!];
    const owner = s.players.find((x) => x.id === s.owned[b.id].owner);
    out.Takeover.push({
      key: o.id,
      label: "Takeover",
      detail: o.enabled ? `Buy ${owner?.name}'s ${b.name} at double price. Once a game` : `${b.name}: ${o.reason}`,
      price: money(o.cost ?? 0),
      priceTone: "ink",
      enabled: o.enabled,
      move: { kind: "takeover", businessId: b.id },
      action: `Take over ${b.name} for ${money(o.cost ?? 0)}`,
      space: spaceOf(b.id),
      preview: "TAKE",
    });
  }
  const loan = opts.find((o) => o.kind === "loan")!;
  out.Loan.push({
    key: "loan",
    label: "Loan",
    detail: loan.enabled ? `Get ${money(LOAN_PRINCIPAL)} now, owe ${money(LOAN_REPAY)}. ${p.loans.length} of ${MAX_LOANS} used` : `Not available: ${loan.reason}`,
    price: `+${money(LOAN_PRINCIPAL)}`,
    priceTone: "gain",
    enabled: loan.enabled,
    move: { kind: "loan" },
    action: `Take ${money(LOAN_PRINCIPAL)} loan`,
    space: null,
    preview: "",
  });
  const repay = opts.filter((o) => o.kind === "repay");
  if (!repay.length) {
    out.Repay.push({
      key: "repay-none",
      label: "Repay",
      detail: "Not available: you have no loan to repay",
      price: "",
      priceTone: "muted",
      enabled: false,
      move: null,
      action: "",
      space: null,
      preview: "",
    });
  } else {
    repay.slice(0, 1).forEach((o, i) =>
      out.Repay.push({
        key: o.id,
        label: "Repay",
        detail: o.enabled ? `Clear a loan. Saves ${money(o.cost ?? 0)} off your final value` : `Not available: ${o.reason}`,
        price: money(o.cost ?? 0),
        priceTone: "ink",
        enabled: o.enabled,
        move: { kind: "repay", loanId: p.loans[i].id },
        action: `Repay ${money(o.cost ?? 0)}`,
        space: null,
        preview: "",
      }),
    );
  }
  for (const own of Object.values(s.owned).filter((b) => b.owner === p.id)) {
    const b = BUSINESS_BY_ID[own.id];
    out.Sell.push({
      key: `sell:${b.id}`,
      label: "Sell",
      detail: `Sell ${b.name} back to the bank`,
      price: `+${money(b.sell)}`,
      priceTone: "gain",
      enabled: true,
      move: { kind: "sell", businessId: b.id },
      action: `Sell ${b.name} for ${money(b.sell)}`,
      space: spaceOf(b.id),
      preview: "SELL",
    });
  }
  out.Deal.push({
    key: "deal",
    label: "Deal",
    detail: "Offer a trade or sale to another player",
    price: "›",
    priceTone: "muted",
    enabled: true,
    move: { kind: "deal" },
    action: "Log the deal",
    space: null,
    preview: "",
  });
  return out;
}

const ORDER = ["Upgrade", "Takeover", "Loan", "Deal", "Sell", "Repay"];

export function pickDefaultRow(groups: Record<string, BossRow[]>): BossRow | null {
  for (const g of ORDER) {
    const r = groups[g]?.find((x) => x.enabled);
    if (r && g !== "Deal" && g !== "Sell" && g !== "Loan") return r;
  }
  return null;
}

export function BossPanel({
  s,
  selected,
  onSelect,
  onConfirm,
  onPass,
  disabled,
}: {
  s: GameState;
  selected: BossRow | null;
  onSelect: (r: BossRow) => void;
  onConfirm: (r: BossRow, note?: string) => void;
  onPass: () => void;
  disabled: boolean;
}) {
  const groups = bossRows(s);
  const left = bossMovesLeft(s);
  const [note, setNote] = useState("");

  const rows: { group: string; rows: BossRow[] }[] = ORDER.map((g) => ({ group: g, rows: groups[g] ?? [] })).filter((g) => g.rows.length);

  return (
    <div className="action boss" key="boss">
      <div className="boss-head">
        <div className="action-title" style={{ fontSize: 24, lineHeight: "30px" }}>
          {left > 1 ? "Choose two boss moves" : "Choose one boss move"}
        </div>
        <div className="mono-label">{left} LEFT</div>
      </div>
      <div className="boss-list">
        {rows.map(({ group, rows }) => {
          const active = rows.find((r) => r.key === selected?.key);
          const shown = active ?? rows.find((r) => r.enabled) ?? rows[0];
          const multi = rows.filter((r) => r.enabled).length > 1;
          return (
            <div key={group}>
              <button
                className={`boss-row${active ? " selected" : ""}${shown.enabled ? "" : " off"}`}
                disabled={!shown.enabled || disabled}
                onClick={() => onSelect(shown)}
              >
                <span className="boss-label">{group}</span>
                <span className="boss-detail">{shown.detail}</span>
                <span className={`boss-price ${shown.priceTone}`}>{shown.enabled ? shown.price : ""}</span>
              </button>
              {active && multi && (
                <div className="boss-targets">
                  {rows
                    .filter((r) => r.enabled)
                    .map((r) => (
                      <button key={r.key} className={`target-pill${r.key === active.key ? " on" : ""}`} onClick={() => onSelect(r)} disabled={disabled}>
                        {r.move && "businessId" in r.move ? BUSINESS_BY_ID[r.move.businessId].name : r.detail}
                      </button>
                    ))}
                </div>
              )}
              {active?.move?.kind === "deal" && (
                <input
                  className="deal-input"
                  autoFocus
                  placeholder="What did you agree? e.g. Sold Café to Max for $150"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") onConfirm(active, note);
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="btn-row" style={{ paddingTop: 4 }}>
        <Btn onClick={() => selected && onConfirm(selected, note)} disabled={!selected || disabled} hotkey="enter">
          {selected ? `${selected.action}${left <= 1 ? " and end turn" : ""}` : "Pick a move"}
        </Btn>
        <Btn kind="ghost" onClick={onPass} disabled={disabled} style={{ width: 96, flex: "none" }}>
          Pass
        </Btn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Players + log                                                       */
/* ------------------------------------------------------------------ */

export function PlayersTable({ s }: { s: GameState }) {
  return (
    <div className="players">
      <div className="players-head">
        <span style={{ width: 24 }} />
        <span className="grow">PLAYERS</span>
        <span className="col-biz">BIZ</span>
        <span className="col-num">CASH</span>
        <span className="col-num">VALUE</span>
      </div>
      {s.players.map((p) => {
        const active = p.id === s.currentPlayerId && s.phase !== "game_over";
        const biz = Object.values(s.owned).filter((b) => b.owner === p.id).length;
        return (
          <div key={p.id} className="player-row" style={{ background: active ? playerTint(p.color) : "transparent" }}>
            <span className="dot" style={{ background: playerHex(p.color) }} />
            <span className="grow pname-wrap">
              <span className="pname">
                {p.name} <span className="pstrat">· {strategyShort(p)}</span>
              </span>
              {p.skipTurns > 0 && <span className="status-tag">BURNOUT</span>}
              {p.halfRent && <span className="status-tag">½ RENT</span>}
            </span>
            <span className="col-biz mono">{biz}</span>
            <span className="col-num mono">
              <AnimatedMoney value={p.cash} />
            </span>
            <span className="col-num mono strong">
              <AnimatedMoney value={companyValue(s, p.id)} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

const LOG_KINDS = new Set(["roll", "buy", "rent", "card", "boss", "fee", "market", "skip"]);

export function TurnLog({ s }: { s: GameState }) {
  const thisRound = s.log.filter((e) => e.round === s.round && LOG_KINDS.has(e.kind));
  const label = thisRound.length ? "THIS ROUND" : "LAST ROUND";
  const pool = thisRound.length ? thisRound : s.log.filter((e) => e.round === s.round - 1 && LOG_KINDS.has(e.kind));
  const lines = pool.slice(-3);
  return (
    <div className="turn-log">
      <div className="mono-label">{label}</div>
      {lines.length === 0 && <div className="log-line muted">Nothing yet. Roll to start the story.</div>}
      {lines.map((e) => (
        <LogLine key={e.id} s={s} e={e} />
      ))}
    </div>
  );
}

export function LogLine({ s, e, full }: { s: GameState; e: LogEntry; full?: boolean }) {
  const p = s.players.find((x) => x.id === e.playerId);
  // Rent lines carry the whole receipt; the panel shows that, so keep the log short.
  const text = !full && e.kind === "rent" ? e.text.split(" — ")[0] + "." : e.text;
  if (p && text.startsWith(p.name)) {
    return (
      <div className="log-line enter">
        <b style={{ color: playerHex(p.color) }}>{p.name}</b>
        {text.slice(p.name.length)}
      </div>
    );
  }
  return <div className="log-line enter">{text}</div>;
}

export function BoardStrategyCard({ p }: { p: Player }) {
  return <img src={STRATEGY_COPY[p.strategy].card} alt="" className="strategy-thumb" />;
}

export type { BossOption };
