import { useEffect, useState, type ReactNode } from "react";
import {
  BUSINESS_BY_ID,
  CARD_ART,
  INDUSTRIES,
  INDUSTRY_META,
  LUCKY_CARDS,
  MARKET_CARDS,
  ROUNDS,
  SPACES,
  STARTING_CASH,
  START_BONUS,
  STRATEGY_ORDER,
  TWIST_CARDS,
  type SpaceType,
} from "../engine/data";
import type { SetupPlayer } from "../engine/engine";
import { BusinessCard, CardBack, MarketCard } from "./Cards";
import { cellRect } from "./geometry";
import { Die } from "./Panel";
import { C, STRATEGY_COPY, money, playerHex } from "./theme";

/* ------------------------------------------------------------------ */
/* What each space does                                                */
/* ------------------------------------------------------------------ */

interface SpaceInfo {
  kicker: string;
  title: string;
  body: ReactNode;
  art: string;
  accent: string;
}

const TYPE_INFO: Record<Exclude<SpaceType, "business">, Omit<SpaceInfo, "art"> & { art: string }> = {
  start: {
    kicker: "CORNER",
    title: "START",
    body: (
      <>
        Everyone begins here. Collect <b>{money(START_BONUS)}</b> each time you pass or land on START. Diversifiers also get <b>+$40</b> for each
        industry they own a business in.
      </>
    ),
    art: CARD_ART.start,
    accent: C.gain,
  },
  burnout: {
    kicker: "CORNER",
    title: "Burnout",
    body: (
      <>
        Landing here is <b>just visiting</b>: nothing happens. If the Audit sends you here, you <b>skip your next turn</b>.
      </>
    ),
    art: CARD_ART.burnout,
    accent: "#E8601C",
  },
  coworking: {
    kicker: "CORNER",
    title: "Co-working",
    body: (
      <>
        Good place to land. You get <b>two boss moves</b> this turn instead of one.
      </>
    ),
    art: CARD_ART.coworking,
    accent: C.blue,
  },
  audit: {
    kicker: "CORNER",
    title: "Audit",
    body: (
      <>
        Go straight to <b>Burnout</b> and <b>skip your next turn</b>. You don't pass START on the way.
      </>
    ),
    art: CARD_ART.audit,
    accent: C.loss,
  },
  lucky: {
    kicker: "DRAW A CARD · 4 SPACES",
    title: "Lucky",
    body: (
      <>
        Flip the top <b>Lucky</b> card. It's always good news: cash from an angel investor, a brand deal, a free intern.
      </>
    ),
    art: CARD_ART.lucky,
    accent: "#C99400",
  },
  plot_twist: {
    kicker: "DRAW A CARD · 2 SPACES",
    title: "Plot Twist",
    body: (
      <>
        Flip the top <b>Plot Twist</b> card. Expect trouble: Wi-Fi down, a bad review, a cofounder quitting.
      </>
    ),
    art: CARD_ART.plot_twist,
    accent: C.twist,
  },
  office_rent: {
    kicker: "FEE",
    title: "Office Rent",
    body: (
      <>
        Pay <b>$100</b> to the bank.
      </>
    ),
    art: CARD_ART.office_rent,
    accent: C.muted,
  },
  tax: {
    kicker: "FEE",
    title: "Tax",
    body: (
      <>
        Pay <b>$150</b> to the bank.
      </>
    ),
    art: CARD_ART.tax,
    accent: C.muted,
  },
};

function spaceInfo(i: number): SpaceInfo {
  const sp = SPACES[i];
  if (sp.type !== "business") return TYPE_INFO[sp.type];
  const b = BUSINESS_BY_ID[sp.business!];
  const ind = INDUSTRY_META[b.industry];
  return {
    kicker: `${ind.name.toUpperCase()} BUSINESS`,
    title: b.name,
    body: (
      <>
        <b>Nobody owns it?</b> Buy it for <b>{money(b.price)}</b>, or skip.
        <br />
        <b>A rival owns it?</b> Pay them rent: <b>{money(b.rent[0])}</b> base, up to <b>{money(b.rent[4])}</b> with a Branch.
        <br />
        <b>You own it?</b> Relax. Own two {ind.name} businesses to start hiring Staff ({money(b.upgrade)} each).
      </>
    ),
    art: CARD_ART[b.id],
    accent: ind.color,
  };
}

/* ------------------------------------------------------------------ */

const STEPS = ["Your kit", "The board", "The cards", "A turn", "Winning"] as const;

export function HowToPlay({ players, onClose, onStart }: { players: SetupPlayer[]; onClose: () => void; onStart?: () => void }) {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  const next = () => (last ? (onStart ?? onClose)() : setStep((n) => n + 1));
  const back = () => setStep((n) => Math.max(0, n - 1));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setStep((n) => Math.min(STEPS.length - 1, n + 1));
      else if (e.key === "ArrowLeft") setStep((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onClose]);

  return (
    <div className="overlay howto-overlay" onClick={onClose}>
      <div className="howto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="How to play">
        <header className="howto-head">
          <div className="mono-label" style={{ color: C.blue }}>
            HOW TO PLAY · {step + 1} / {STEPS.length}
          </div>
          <nav className="howto-tabs">
            {STEPS.map((t, i) => (
              <button key={t} className={`howto-tab${i === step ? " on" : ""}${i < step ? " done" : ""}`} onClick={() => setStep(i)}>
                <span>{i + 1}</span>
                {t}
              </button>
            ))}
          </nav>
          <button className="chip-btn" onClick={onStart ?? onClose}>
            {onStart ? "SKIP & PLAY" : "CLOSE"}
          </button>
        </header>

        <div className="howto-body" key={step}>
          {step === 0 && <KitPage players={players} />}
          {step === 1 && <BoardPage />}
          {step === 2 && <CardsPage />}
          {step === 3 && <TurnPage />}
          {step === 4 && <WinPage />}
        </div>

        <footer className="howto-foot">
          <div className="howto-dots">
            {STEPS.map((t, i) => (
              <i key={t} className={i === step ? "on" : ""} />
            ))}
          </div>
          <div className="btn-row">
            {step > 0 && (
              <button className="btn btn-ghost" onClick={back}>
                Back
              </button>
            )}
            <button className="btn btn-primary" onClick={next}>
              {last ? (onStart ? "Start game" : "Got it") : `Next: ${STEPS[step + 1]}`}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1 · What everyone gets                                              */
/* ------------------------------------------------------------------ */

function KitPage({ players }: { players: SetupPlayer[] }) {
  return (
    <div className="howto-page">
      <div className="howto-intro">
        <h2>Build the most valuable company in {ROUNDS} rounds.</h2>
        <p>Buy businesses, collect rent from rivals, hire Staff, and ride the market. Here's what's on the table.</p>
      </div>

      <div className="mono-label">EVERY PLAYER GETS</div>
      <div className="kit-row">
        <KitItem label="Cash" note={`${money(STARTING_CASH)} from the bank`}>
          <div className="cash-stack">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ transform: `translate(${i * 6}px, ${-i * 6}px) rotate(${-4 + i * 4}deg)` }}>
                $500
              </span>
            ))}
          </div>
        </KitItem>
        <KitItem label="A pawn" note="Your colour on the board">
          <div className="kit-pawns">
            {["#1250D0", "#E5484D", "#2E9D6B", "#F0A020"].map((c, i) => (
              <span key={c} style={{ background: c, animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
        </KitItem>
        <KitItem label="A strategy card" note="Your secret edge all game">
          <div className="kit-strats">
            {STRATEGY_ORDER.map((id, i) => (
              <img key={id} src={STRATEGY_COPY[id].card} alt="" style={{ rotate: `${(i - 1.5) * 7}deg`, translate: `${(i - 1.5) * 22}px ${Math.abs(i - 1.5) * 6}px` }} />
            ))}
          </div>
        </KitItem>
        <KitItem label="One boss move" note="Every turn, after you act">
          <div className="kit-boss">BOSS</div>
        </KitItem>
      </div>

      <div className="mono-label">{players.length ? "THIS GAME'S STRATEGIES" : "THE FOUR STRATEGIES"}</div>
      <div className="strat-grid">
        {(players.length ? players.map((p) => ({ id: p.strategy ?? "differentiator", p })) : STRATEGY_ORDER.map((id) => ({ id, p: null }))).map(({ id, p }, i) => {
          const copy = STRATEGY_COPY[id];
          return (
            <div className="strat-tile" key={i}>
              <img src={copy.card} alt="" />
              <div>
                {p && (
                  <div className="strat-who">
                    <i style={{ background: playerHex(p.color ?? "blue") }} />
                    {p.name}
                    {p.isBot ? <em>BOT</em> : null}
                  </div>
                )}
                <b>
                  {copy.name}
                  {id === "niche" && p?.nicheIndustry ? ` · ${INDUSTRY_META[p.nicheIndustry].name}` : ""}
                </b>
                <span>{copy.perk}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mono-label">SHARED ON THE TABLE</div>
      <div className="shared-row">
        <Shared n="1" label="Board" note="24 spaces in a loop" />
        <Shared n="12" label="Business cards" note="4 industries × 3" />
        <Shared n={String(LUCKY_CARDS.length)} label="Lucky cards" note="Good news" color={C.lucky} />
        <Shared n={String(TWIST_CARDS.length)} label="Plot Twist cards" note="Bad news" color={C.twist} />
        <Shared n={String(MARKET_CARDS.length)} label="Market cards" note="One per round" color={C.ink} />
        <Shared n="2" label="Dice" note="Roll both each turn" />
      </div>
    </div>
  );
}

function KitItem({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="kit-item">
      <div className="kit-visual">{children}</div>
      <b>{label}</b>
      <span>{note}</span>
    </div>
  );
}

function Shared({ n, label, note, color }: { n: string; label: string; note: string; color?: string }) {
  return (
    <div className="shared">
      <b style={color ? { color: color === C.lucky ? "#B88400" : color } : undefined}>{n}</b>
      <div>
        <div>{label}</div>
        <span>{note}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2 · The board                                                       */
/* ------------------------------------------------------------------ */

const LEGEND: { label: string; idx: number; color: string }[] = [
  { label: "START", idx: 0, color: C.gain },
  { label: "Businesses", idx: 1, color: INDUSTRY_META.food.color },
  { label: "Lucky", idx: 2, color: C.lucky },
  { label: "Plot Twist", idx: 8, color: C.twist },
  { label: "Fees", idx: 5, color: C.muted },
  { label: "Burnout", idx: 6, color: "#E8601C" },
  { label: "Co-working", idx: 12, color: C.blue },
  { label: "Audit", idx: 18, color: C.loss },
];

function BoardPage() {
  const [sel, setSel] = useState(0);
  const info = spaceInfo(sel);
  const r = cellRect(sel);
  const pct = (v: number) => `${(v / 788) * 100}%`;
  const corner = r.edge === "corner";

  return (
    <div className="howto-page board-page">
      <div className="mini-board-wrap">
        <div className="mini-board">
          <img src="board.png" alt="The HUSTLE board" draggable={false} />
          {SPACES.map((sp) => {
            const c = cellRect(sp.index);
            return (
              <button
                key={sp.index}
                className={`hotspot${sp.index === sel ? " on" : ""}`}
                style={{ left: pct(c.x), top: pct(c.y), width: pct(c.w), height: pct(c.h) }}
                onClick={() => setSel(sp.index)}
                onMouseEnter={() => setSel(sp.index)}
                aria-label={sp.label}
              />
            );
          })}
          <div className="mini-arrow">
            <span>START HERE · MOVE CLOCKWISE</span>
          </div>
        </div>
        <div className="mini-hint">Tap any space to see what it does.</div>
      </div>

      <div className="space-detail">
        <div className="space-legend">
          {LEGEND.map((l) => {
            const active = l.label === "Businesses" ? SPACES[sel].type === "business" : l.label === "Fees" ? ["office_rent", "tax"].includes(SPACES[sel].type) : SPACES[l.idx].type === SPACES[sel].type;
            return (
              <button key={l.label} className={`legend-chip${active ? " on" : ""}`} onClick={() => setSel(l.idx)}>
                <i style={{ background: l.color }} />
                {l.label}
              </button>
            );
          })}
        </div>
        <div className="space-card" key={sel}>
          <img className={corner ? "sq" : ""} src={info.art} alt="" />
          <div className="space-text">
            <div className="mono-label" style={{ color: info.accent }}>
              {info.kicker} · SPACE {sel === 0 ? "0" : sel}
            </div>
            <h3>{info.title}</h3>
            <p>{info.body}</p>
          </div>
        </div>
        <div className="industry-row">
          {INDUSTRIES.map((ind) => (
            <div key={ind} className="industry">
              <i style={{ background: INDUSTRY_META[ind].color }} />
              <b>{INDUSTRY_META[ind].name}</b>
              <span>
                {ind === "food" ? "bottom" : ind === "fashion" ? "left" : ind === "tech" ? "top" : "right"} side
              </span>
            </div>
          ))}
        </div>
        <div className="mono-small" style={{ textTransform: "none", letterSpacing: 0 }}>
          Businesses get pricier as you go round: Food is cheapest, Media is the most expensive.
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3 · The cards                                                       */
/* ------------------------------------------------------------------ */

function CardsPage() {
  return (
    <div className="howto-page cards-page">
      <div className="card-col">
        <div className="card-stage biz-stage">
          <BusinessCard id="sneaker_shop" width={170} />
          <div className="callouts">
            <span style={{ top: "14%" }}>Industry & name</span>
            <span style={{ top: "34%" }}>Price to buy</span>
            <span style={{ top: "42%" }}>Rent rivals pay you</span>
            <span style={{ top: "57%" }}>Rent with Staff</span>
            <span style={{ top: "72%" }}>Rent with a Branch</span>
            <span style={{ top: "90%" }}>Upgrade cost</span>
          </div>
        </div>
        <h3>Business cards</h3>
        <p>
          You get the card when you buy the business. Own <b>2 in one industry</b> to hire Staff. <b>3 Staff</b> unlock a Branch. Each upgrade
          raises the rent.
        </p>
      </div>

      <div className="card-col">
        <div className="card-stage decks">
          <div style={{ rotate: "-6deg" }}>
            <CardBack deck="lucky" width={120} />
          </div>
          <div style={{ rotate: "5deg", marginLeft: -20 }}>
            <CardBack deck="twist" width={120} />
          </div>
        </div>
        <h3>Lucky & Plot Twist</h3>
        <p>
          Land on one of those spaces and flip the top card. <b style={{ color: "#A67800" }}>Lucky</b> pays you.{" "}
          <b style={{ color: C.twist }}>Plot Twist</b> costs you.
        </p>
        <ul className="mini-list">
          <li>Angel Investor: collect $300</li>
          <li>Brand Deal: every player pays you $50</li>
          <li>Bad Review: half rent until your next turn</li>
        </ul>
      </div>

      <div className="card-col">
        <div className="card-stage decks">
          <div className="slot-tag">
            <MarketCard id="food_festival" width={120} />
            <span>NOW</span>
          </div>
          <div className="slot-tag faded">
            <MarketCard id="recession" width={120} />
            <span>NEXT</span>
          </div>
        </div>
        <h3>Market cards</h3>
        <p>
          The middle of the board shows two cards. <b>NOW</b> is in play this round. <b>NEXT</b> warns you what's coming, so plan ahead.
        </p>
        <ul className="mini-list">
          <li>Food Festival: Food rent doubles</li>
          <li>Recession: all rent is halved</li>
          <li>New Regulation: pay $20 per business</li>
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4 · A turn                                                          */
/* ------------------------------------------------------------------ */

function TurnPage() {
  return (
    <div className="howto-page turn-page">
      <div className="turn-steps">
        <div className="turn-step">
          <div className="turn-num">1</div>
          <div className="turn-visual">
            <Die value={4} size={44} />
            <Die value={5} size={44} />
          </div>
          <h3>Roll</h3>
          <p>Roll both dice and move your pawn that many spaces, clockwise. Pass START to collect $200.</p>
        </div>
        <div className="turn-arrow">→</div>
        <div className="turn-step">
          <div className="turn-num">2</div>
          <div className="turn-visual">
            <img src={CARD_ART.sneaker_shop} alt="" className="turn-tile" />
          </div>
          <h3>Act on the space</h3>
          <p>Buy the business, pay rent, draw a card or pay a fee. The panel tells you what you can do.</p>
        </div>
        <div className="turn-arrow">→</div>
        <div className="turn-step">
          <div className="turn-num">3</div>
          <div className="turn-visual">
            <div className="kit-boss">BOSS</div>
          </div>
          <h3>One boss move</h3>
          <p>Pick one move, or pass. Then the next player goes.</p>
        </div>
      </div>

      <div className="mono-label">BOSS MOVES</div>
      <div className="boss-grid">
        <div>
          <b>Upgrade</b>
          <span>Hire Staff when you own 2 businesses in an industry. 3 Staff unlock a Branch.</span>
        </div>
        <div>
          <b>Takeover</b>
          <span>Once a game: buy a rival's unstaffed business in your industry at double price.</span>
        </div>
        <div>
          <b>Loan</b>
          <span>Get $300 now, repay $400 later. Two loans at most.</span>
        </div>
        <div>
          <b>Sell</b>
          <span>Sell a business back to the bank for the amount on its card.</span>
        </div>
      </div>
      <div className="bot-note">
        <i />
        Bots take their turns on their own. A caption above the panel tells you what each bot is doing.
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5 · Winning                                                         */
/* ------------------------------------------------------------------ */

function WinPage() {
  return (
    <div className="howto-page win-page">
      <div className="win-track">
        {Array.from({ length: ROUNDS }, (_, i) => (
          <span key={i} className={i === ROUNDS - 1 ? "end" : ""} style={{ animationDelay: `${i * 50}ms` }}>
            {i + 1}
          </span>
        ))}
      </div>
      <p className="win-lead">
        The game lasts <b>{ROUNDS} rounds</b>. A round ends when everyone has had a turn. Then the NEXT market card slides into NOW and you
        see who earned the most.
      </p>
      <div className="formula">
        <div className="mono-label">COMPANY VALUE</div>
        <div className="formula-row">
          <span className="term">Cash</span>
          <span className="op">+</span>
          <span className="term">Business prices</span>
          <span className="op">+</span>
          <span className="term">Upgrade spend</span>
          <span className="op">−</span>
          <span className="term neg">$400 per unpaid loan</span>
        </div>
      </div>
      <p className="win-lead">
        Highest company value after round {ROUNDS} wins. Cash alone won't do it: businesses and upgrades count too.
      </p>
    </div>
  );
}
