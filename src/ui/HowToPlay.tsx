import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { BUSINESS_BY_ID, CARD_ART, LUCKY_CARDS, PLAYER_COLORS, ROUNDS, STRATEGY_ORDER, TWIST_CARDS, type MarketId, type StrategyId } from "../engine/data";
import type { SetupPlayer } from "../engine/engine";
import { BusinessCard, DrawCard, MarketCard } from "./Cards";
import { STRATEGY_COPY, money, playerHex } from "./theme";

/**
 * The How to Play guide. It follows the "HUSTLE Component Guide" page in Paper,
 * slide for slide, with the wording adjusted where the app plays differently
 * from the printed game (the app is the bank and keeps the score).
 */

const SLIDES = [
  "Welcome",
  "In the box",
  "The board",
  "The spaces",
  "Business cards",
  "Staff, Branch, Takeover",
  "Money and loans",
  "Strategy cards",
  "Market cards",
  "Lucky and Plot Twist",
  "Small pieces",
  "One turn, every piece",
] as const;

export function HowToPlay({ players, onClose, onStart }: { players: SetupPlayer[]; onClose: () => void; onStart?: () => void }) {
  const [step, setStep] = useState(0);
  const total = SLIDES.length;
  const last = step === total - 1;
  const next = () => (last ? (onStart ?? onClose)() : setStep((n) => n + 1));
  const back = () => setStep((n) => Math.max(0, n - 1));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setStep((n) => Math.min(total - 1, n + 1));
      else if (e.key === "ArrowLeft") setStep((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onClose, total]);

  const pages: ReactNode[] = [
    <Cover key="c" />,
    <InTheBox key="b" />,
    <TheBoard key="tb" />,
    <TheSpaces key="s" />,
    <BusinessCards key="bc" />,
    <Tokens key="t" />,
    <Money key="m" />,
    <Strategies key="st" players={players} />,
    <Market key="mk" />,
    <Surprises key="lp" />,
    <SmallPieces key="sp" />,
    <Example key="ex" />,
  ];

  return (
    <div className="overlay howto-overlay" onClick={onClose}>
      <div className="howto guide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="How to play">
        <header className="g-head">
          <div className="g-brand">HOW TO PLAY</div>
          <nav className="g-progress" aria-label="Pages">
            {SLIDES.map((t, i) => (
              <button key={t} className={i === step ? "on" : i < step ? "done" : ""} onClick={() => setStep(i)} aria-label={`${i + 1}. ${t}`} title={t} />
            ))}
          </nav>
          <button className="g-skip" onClick={onStart ?? onClose}>
            {onStart ? "SKIP & PLAY" : "CLOSE"}
          </button>
        </header>

        <div className="g-body" key={step}>
          {pages[step]}
        </div>

        <footer className="g-foot">
          <div className="g-count">
            {String(step + 1).padStart(2, "0")} / {total}
          </div>
          <div className="btn-row">
            {step > 0 && (
              <button className="btn btn-ghost" onClick={back}>
                Back
              </button>
            )}
            <button className={`btn ${last ? "btn-primary" : "btn-dark"}`} onClick={next}>
              {last ? (onStart ? "Start game" : "Got it") : `Next: ${SLIDES[step + 1]}`}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function Kicker({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="g-kicker">
      {String(n).padStart(2, "0")} / 12 · {children}
    </div>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h2 className="g-title">{children}</h2>;
}

function Ruled({ title, children, color, style }: { title: ReactNode; children: ReactNode; color?: string; style?: CSSProperties }) {
  return (
    <div className="g-ruled" style={{ borderTopColor: color, ...style }}>
      <h4 style={{ color }}>{title}</h4>
      <p>{children}</p>
    </div>
  );
}

function Token({ kind, size = 46 }: { kind: string; size?: number }) {
  if (kind === "TAKEOVER")
    return (
      <span className="g-token take" style={{ height: size, fontSize: size * 0.3 }}>
        TAKEOVER
      </span>
    );
  return (
    <span className={`g-token ${kind === "B" ? "sq" : ""}`} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {kind}
    </span>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

function Pips({ n, size = 64 }: { n: number; size?: number }) {
  const d = Math.round(size * 0.17);
  return (
    <span className="g-die" style={{ width: size, height: size, borderRadius: size * 0.17 }}>
      {PIPS[n].map(([x, y], i) => (
        <i key={i} style={{ width: d, height: d, left: `calc(${22 + x * 28}% - ${d / 2}px)`, top: `calc(${22 + y * 28}% - ${d / 2}px)` }} />
      ))}
    </span>
  );
}

const NOTES = [
  { v: 500, n: 2, bg: "#F6C9CF", ink: "#C8364A" },
  { v: 100, n: 3, bg: "#D3E8C4", ink: "#3E7D2C" },
  { v: 50, n: 3, bg: "#F7DE95", ink: "#8A5E00" },
  { v: 10, n: 3, bg: "#C9DCF4", ink: "#2D63B0" },
  { v: 5, n: 4, bg: "#E2D3F5", ink: "#6B3FB0" },
];

function Note({ v, bg, ink, w = 190 }: { v: number; bg: string; ink: string; w?: number }) {
  return (
    <span className="g-note" style={{ width: w, height: Math.round(w * 0.48), background: bg, color: ink, borderColor: ink }}>
      <em>HUSTLE BANK</em>
      <b style={{ fontSize: Math.round(w * 0.2) }}>${v}</b>
      <i style={{ background: ink }}>{v}</i>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 01 · Cover                                                          */
/* ------------------------------------------------------------------ */

function Cover() {
  return (
    <div className="g-cover">
      <div className="g-cover-text">
        <div className="g-kicker">COMPONENT GUIDE · 2–4 PLAYERS · {ROUNDS} ROUNDS</div>
        <div className="g-hero">HUSTLE</div>
        <div className="g-hero-sub">
          Every piece.
          <br />
          What it does.
          <br />
          What happens when you use it.
        </div>
        <p className="g-lead">A tour of the game, piece by piece, with the real cards and a worked example for each. Use the arrows or tap Next.</p>
      </div>
      <div className="g-cover-cards">
        <div style={{ rotate: "-6deg", left: "2%", top: "6%" }}>
          <BusinessCard id="cafe" width={150} />
        </div>
        <div style={{ rotate: "4deg", left: "48%", top: "0%" }}>
          <img src={CARD_ART.differentiator} alt="" style={{ width: 150, display: "block" }} />
        </div>
        <div style={{ rotate: "-3deg", left: "12%", top: "50%" }}>
          <MarketCard id="food_festival" width={150} />
        </div>
        <div style={{ rotate: "7deg", left: "56%", top: "44%" }}>
          <DrawCard deck="lucky" title="Went Viral!" text="Collect $200 from the bank." width={150} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 02 · In the box                                                     */
/* ------------------------------------------------------------------ */

function InTheBox() {
  const items: { title: string; text: string; art: ReactNode }[] = [
    { title: "1 BOARD", text: "24 spaces. Your pawn walks it clockwise, and every landing triggers something.", art: <img src="board.png" alt="" className="g-box-board" /> },
    {
      title: "12 BUSINESS CARDS",
      text: "What you can own. Price, rent, and the Staff and Branch ladder.",
      art: (
        <>
          <BusinessCard id="tea_stall" width={96} />
          <BusinessCard id="phone_repair" width={96} />
        </>
      ),
    },
    {
      title: "4 STRATEGY CARDS",
      text: "Your secret edge. You get one before round 1 and it bends the rules for you.",
      art: (
        <>
          <img src={CARD_ART.niche} alt="" />
          <img src={CARD_ART.cost_leader} alt="" />
        </>
      ),
    },
    {
      title: "8 MARKET CARDS",
      text: "The economy. One on NOW, one on NEXT, so everyone can plan ahead.",
      art: (
        <>
          <MarketCard id="ai_boom" width={96} />
          <MarketCard id="recession" width={96} />
        </>
      ),
    },
    {
      title: "LUCKY + PLOT TWIST",
      text: `${LUCKY_CARDS.length + TWIST_CARDS.length} draw cards: good surprises in yellow, bad ones in red.`,
      art: (
        <>
          <DrawCard deck="lucky" title="Angel Investor" text="Collect $300 from the bank." width={96} />
          <DrawCard deck="twist" title="Wi-Fi Down" text="Pay $100 to the bank." width={96} />
        </>
      ),
    },
    {
      title: "MONEY",
      text: "$5 to $500 notes. $1,500 each to start; the bank holds the rest.",
      art: (
        <span className="g-box-notes">
          <Note {...NOTES[0]} w={150} />
          <Note {...NOTES[2]} w={150} />
        </span>
      ),
    },
    {
      title: "TOKENS, PAWNS, DICE",
      text: "Your pawn, Staff and Branch markers, a Takeover token, plus 2 dice.",
      art: (
        <span className="g-box-tokens">
          <span>
            <span className="g-pawn" style={{ background: PLAYER_COLORS[0].hex }}>
              P1
            </span>
            <Token kind="TAKEOVER" size={44} />
          </span>
          <span>
            <Token kind="S" size={40} />
            <Token kind="B" size={40} />
            <Pips n={3} size={40} />
          </span>
        </span>
      ),
    },
    {
      title: "SCORE SHEET",
      text: "Where company value is totalled. In the app, the players table keeps it for you.",
      art: <ScoreSheet small />,
    },
  ];
  return (
    <div className="g-page">
      <div className="g-headrow">
        <div>
          <Kicker n={2}>IN THE BOX</Kicker>
          <Title>Everything in the box</Title>
        </div>
        <p className="g-side-lead">Eight kinds of pieces. Each does one job: they tell you where you are, what you own, what the world is doing, and who is winning.</p>
      </div>
      <div className="g-box-grid">
        {items.map((it, i) => (
          <div key={it.title} className="g-box-item" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="g-box-art">{it.art}</div>
            <h4>{it.title}</h4>
            <p>{it.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScoreSheet({ small }: { small?: boolean }) {
  const rows = ["Player name", "Strategy card", "Cash", "+ Business prices", "+ Money spent on upgrades", "− Loans owed", "= COMPANY VALUE"];
  return (
    <div className={`g-sheet${small ? " small" : ""}`}>
      {rows.map((r) => (
        <div key={r}>
          <span>{r}</span>
          <i />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 03 · The board                                                      */
/* ------------------------------------------------------------------ */

const BOARD_MARKS = [
  { k: "A", x: 95.5, y: 80.5, title: "START CORNER", text: "Collect $200 every time you pass or land on it. Over 12 rounds you lap the board about three times, so this is steady income." },
  { k: "B", x: 49.5, y: 49.5, title: "NOW AND NEXT SLOTS", text: "Two Market cards sit face up. NOW is in effect this round; NEXT is the warning for the following one. At round end NEXT slides to NOW." },
  { k: "C", x: 21, y: 73, title: "ROUND TRACKER", text: "The round marker steps from 1 to 12 once everyone has played. When it passes 12, the game ends and you count your company value." },
  { k: "D", x: 43, y: 81, title: "COLOUR BANDS", text: "Orange Food, pink Fashion, blue Tech, green Media. Three businesses per colour. Own all three and their rent doubles." },
];

function TheBoard() {
  const [hot, setHot] = useState<string | null>(null);
  return (
    <div className="g-page g-board-page">
      <div className="g-board-left">
        <Kicker n={3}>THE BOARD</Kicker>
        <Title>The board</Title>
        <div className="g-board-img">
          <img src="board.png" alt="The HUSTLE board" draggable={false} />
          {BOARD_MARKS.map((m) => (
            <button
              key={m.k}
              className={`g-mark${hot === m.k ? " on" : ""}`}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
              onMouseEnter={() => setHot(m.k)}
              onMouseLeave={() => setHot(null)}
              onClick={() => setHot(m.k)}
            >
              {m.k}
            </button>
          ))}
        </div>
      </div>
      <div className="g-callouts">
        <p className="g-lead">One loop of 24 spaces. You roll two dice, walk that many spaces clockwise, and whatever you land on happens.</p>
        {BOARD_MARKS.map((m) => (
          <div key={m.k} className={`g-callout${hot === m.k ? " on" : ""}`} onMouseEnter={() => setHot(m.k)} onMouseLeave={() => setHot(null)}>
            <span className="g-mark static">{m.k}</span>
            <div>
              <h4>{m.title}</h4>
              <p>{m.text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 04 · The spaces                                                     */
/* ------------------------------------------------------------------ */

const SPACE_ROWS: { art: string; sq?: boolean; title: string; text: string }[] = [
  { art: CARD_ART.cafe, title: "BUSINESS · 12 SPACES", text: "Unowned: buy it at the printed price and take its card. Owned by a rival: pay them the rent. Yours: nothing happens." },
  { art: CARD_ART.lucky, title: "LUCKY · 4 SPACES", text: "Draw the top Lucky card and do what it says. Always good news: cash, free Staff or a rival's money." },
  { art: CARD_ART.plot_twist, title: "PLOT TWIST · 2 SPACES", text: "Draw the top Plot Twist card and do it. Bad news: a fee, a lost Staff, or half rent until your next turn." },
  { art: CARD_ART.office_rent, title: "OFFICE RENT", text: "Pay the bank $100. Every company has overheads." },
  { art: CARD_ART.tax, title: "TAX", text: "Pay the bank $150. There is no way around it, so keep a cash cushion." },
  { art: CARD_ART.start, sq: true, title: "START", text: "Collect $200 each time you pass or land on it. It is the only space that pays you for just moving." },
  { art: CARD_ART.coworking, sq: true, title: "CO-WORKING", text: "You get one extra boss move this turn: two upgrades, or an upgrade plus a loan." },
  { art: CARD_ART.audit, sq: true, title: "AUDIT", text: "Go straight to Burnout with no START money, and skip your next turn." },
  { art: CARD_ART.burnout, sq: true, title: "BURNOUT", text: "Landing here by dice means you are just visiting: nothing happens. It only hurts if an Audit sends you." },
];

function TheSpaces() {
  return (
    <div className="g-page">
      <Kicker n={4}>THE SPACES</Kicker>
      <Title>What happens when you land</Title>
      <div className="g-space-grid">
        {SPACE_ROWS.map((r, i) => (
          <div key={r.title} className="g-space" style={{ animationDelay: `${i * 35}ms` }}>
            <div className="g-space-art">
              <img src={r.art} alt="" className={r.sq ? "sq" : ""} />
            </div>
            <div>
              <h4>{r.title}</h4>
              <p>{r.text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="g-foot-note">12 BUSINESSES + 4 LUCKY + 2 PLOT TWIST + OFFICE RENT + TAX + 4 CORNERS (START, BURNOUT, CO-WORKING, AUDIT) = 24 SPACES</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 05 · Business cards                                                 */
/* ------------------------------------------------------------------ */

function BusinessCards() {
  const cafe = BUSINESS_BY_ID.cafe;
  const ladder: [string, number][] = [
    ["Base", cafe.rent[0]],
    ["1 Staff", cafe.rent[1]],
    ["2 Staff", cafe.rent[2]],
    ["3 Staff", cafe.rent[3]],
    ["Branch", cafe.rent[4]],
  ];
  const max = cafe.rent[4];
  return (
    <div className="g-page">
      <Kicker n={5}>BUSINESS CARDS</Kicker>
      <Title>Business cards: what you own</Title>
      <div className="g-biz">
        <div className="g-biz-card">
          <BusinessCard id="cafe" width={220} />
        </div>
        <div className="g-anatomy">
          <div className="g-label">READING THE CARD</div>
          <div>
            <h5 style={{ color: "#F28C1E" }}>COLOUR BAND = INDUSTRY</h5>
            <p>Food, Fashion, Tech or Media. Three cards per industry.</p>
          </div>
          <div>
            <h5>PRICE {money(cafe.price)}</h5>
            <p>What you pay the bank to own it. It also counts toward your final company value.</p>
          </div>
          <div>
            <h5>RENT {money(cafe.rent[0])}</h5>
            <p>What a rival pays you when they land here.</p>
          </div>
          <div>
            <h5>1, 2, 3 STAFF, THEN BRANCH</h5>
            <p>The rent ladder. Each upgrade you place raises the rent to the next line.</p>
          </div>
          <div>
            <h5>
              UPGRADE {money(cafe.upgrade)} · SELL BACK {money(cafe.sell)}
            </h5>
            <p>Cost of each Staff or Branch, and what the bank pays if you sell the business back (half its price).</p>
          </div>
        </div>
        <div className="g-ladder">
          <div className="g-label">CAFÉ RENT, STEP BY STEP</div>
          {ladder.map(([k, v], i) => (
            <div key={k} className="g-ladder-row">
              <span>{k}</span>
              <span className="g-bar-track">
                <i style={{ width: `${(v / max) * 100}%`, background: i === 4 ? "#1B221F" : "#F28C1E", animationDelay: `${150 + i * 90}ms` }} />
              </span>
              <b>{money(v)}</b>
            </div>
          ))}
          <p>Fully built (four upgrades, $200 spent), one landing pays 15 times the base rent.</p>
        </div>
      </div>
      <div className="g-three">
        <Ruled title="1. YOU LAND ON IT UNOWNED">Pay $120 to the bank and take the card. From now on, rivals who land here pay you.</Ruled>
        <Ruled title="2. A RIVAL OWNS IT">You pay them the rent for how many Staff they have placed. Land on your own: nothing happens.</Ruled>
        <Ruled title="3. YOU OWN THE WHOLE SET" color="#F28C1E">
          Tea Stall + Burger Cart + Café: the rent on each doubles ($25 becomes $50).
        </Ruled>
      </div>
      <div className="g-foot-note">UPGRADE COST PER STEP · FOOD $50 · FASHION $100 · TECH $150 · MEDIA $200</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 06 · Staff, Branch, Takeover                                        */
/* ------------------------------------------------------------------ */

function Tokens() {
  const r = BUSINESS_BY_ID.cafe.rent;
  const rows: { label: string; tokens: string[]; rent: number }[] = [
    { label: "No tokens", tokens: [], rent: r[0] },
    { label: "1 Staff", tokens: ["S"], rent: r[1] },
    { label: "2 Staff", tokens: ["S", "S"], rent: r[2] },
    { label: "3 Staff", tokens: ["S", "S", "S"], rent: r[3] },
    { label: "Branch", tokens: ["S", "S", "S", "B"], rent: r[4] },
  ];
  return (
    <div className="g-page">
      <Kicker n={6}>STAFF, BRANCH, TAKEOVER</Kicker>
      <Title>The tokens that change the rent</Title>
      <div className="g-two">
        <div className="g-token-ladder">
          <div className="g-label">TOKENS ON YOUR BUSINESS · CAFÉ EXAMPLE</div>
          {rows.map((row, i) => (
            <div key={row.label} className="g-tl-row">
              <span className="g-tl-label">{row.label}</span>
              <span className="g-tl-tokens">{row.tokens.length ? row.tokens.map((t, j) => <Token key={j} kind={t} size={38} />) : <em>just the card</em>}</span>
              <b style={{ color: i === 4 ? "#DC2019" : undefined }}>{money(row.rent)}</b>
            </div>
          ))}
          <p>Each step costs $50 on a Food card. Every dollar you spend on upgrades still counts toward your final company value, so upgrading raises your income without costing you score.</p>
        </div>
        <div className="g-token-rules">
          <div className="g-tr">
            <span className="g-tr-slot">
              <Token kind="S" size={52} />
            </span>
            <div>
              <h4>STAFF · UP TO 3 PER BUSINESS</h4>
              <p>Pay the upgrade cost and place it on a business you own, but only in an industry where you own two or more businesses. Rent jumps at once, and a card with Staff cannot be taken over.</p>
            </div>
          </div>
          <div className="g-tr">
            <span className="g-tr-slot">
              <Token kind="B" size={52} />
            </span>
            <div>
              <h4>BRANCH · THE TOP TIER</h4>
              <p>Unlocked only after 3 Staff on the same card. It sets the highest rent on the card: 15 times base.</p>
            </div>
          </div>
          <div className="g-tr">
            <span className="g-tr-slot">
              <Token kind="TAKEOVER" size={52} />
            </span>
            <div>
              <h4>TAKEOVER · ONCE PER GAME</h4>
              <p>Pay a rival double the price for a business with no Staff, in an industry you already own in. It moves to you with its card. Example: you hold Tea Stall, so you pay $240 for their Café.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 07 · Money and loans                                                */
/* ------------------------------------------------------------------ */

function Money() {
  return (
    <div className="g-page">
      <Kicker n={7}>MONEY AND LOANS</Kicker>
      <Title>Money: $1,500 each, to begin</Title>
      <div className="g-notes">
        {NOTES.map((n) => (
          <div key={n.v}>
            <Note {...n} />
            <b>
              {n.n} × ${n.v} = {money(n.n * n.v)}
            </b>
          </div>
        ))}
      </div>
      <div className="g-three">
        <Ruled title="THE BANK">The app is the bank. Money flows in when you buy, upgrade or pay fees. It flows out for START ($200) and for Lucky cards such as Angel Investor.</Ruled>
        <Ruled title="LOAN · BOSS MOVE" color="#DC2019">
          Take $300 from the bank now, and you owe $400 later. Repay on any later turn. Maximum 2 loans. Any loan you have not repaid at the end subtracts $400 from your score.
        </Ruled>
        <Ruled title="CAN'T PAY?">Your cash can dip below zero, but nobody is knocked out. Sell businesses back to the bank for half price, or take a loan, to climb out.</Ruled>
      </div>
      <div className="g-band">
        <div className="g-band-title">WHAT A LOAN REALLY COSTS</div>
        <div className="g-band-num">
          <span>YOU RECEIVE</span>
          <b>+$300</b>
        </div>
        <div className="g-band-arrow">→</div>
        <div className="g-band-num">
          <span>YOU REPAY</span>
          <b>−$400</b>
        </div>
        <p>A loan is a $100 bet. Worth it only if the $300 buys a business or an upgrade that earns more than $100 back before round 12.</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 08 · Strategy cards                                                 */
/* ------------------------------------------------------------------ */

const STRAT_NOTES: Record<StrategyId, { when: string; text: string }> = {
  cost_leader: { when: "EVERY BUY AND UPGRADE", text: "Burger Cart costs $70, not $100. A Food Staff costs $20, not $50. You build faster and keep more cash." },
  differentiator: { when: "EVERY RENT YOU COLLECT", text: "A rival lands on your Café ($25 rent) and you collect $55. The more traffic your spaces get, the more it pays." },
  niche: { when: "RENT IN YOUR NAMED INDUSTRY", text: "Name Media. Your Podcast rent of $65 becomes $125. Own all three Media cards for the biggest effect." },
  diversifier: { when: "EVERY TIME YOU PASS START", text: "Own Food, Tech and Media and START pays $200 + 3 × $40 = $320. Spread out to be paid for it." },
};

function Strategies({ players }: { players: SetupPlayer[] }) {
  return (
    <div className="g-page">
      <Kicker n={8}>STRATEGY CARDS</Kicker>
      <Title>Strategy cards: your secret edge</Title>
      <div className="g-strats">
        {STRATEGY_ORDER.map((id, i) => {
          const who = players.filter((p) => p.strategy === id);
          return (
            <div key={id} className="g-strat" style={{ animationDelay: `${i * 60}ms` }}>
              <img src={STRATEGY_COPY[id].card} alt={STRATEGY_COPY[id].name} />
              {who.length > 0 && (
                <div className="g-dealt">
                  {who.map((p) => (
                    <span key={p.name}>
                      <i style={{ background: playerHex(p.color ?? "blue") }} />
                      {p.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="g-when">WHEN IT TRIGGERS: {STRAT_NOTES[id].when}</div>
              <p>{STRAT_NOTES[id].text}</p>
            </div>
          );
        })}
      </div>
      <p className="g-wide">
        Each player gets one before round 1{players.length ? " (shown under each card for this game)" : ""}. Each card rewards a different style of play, so there is no single best choice: it depends on what you can buy and what your rivals do.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 09 · Market cards                                                   */
/* ------------------------------------------------------------------ */

const INDUSTRY_MARKETS: [MarketId, string][] = [
  ["food_festival", "Café rent $25 becomes $50."],
  ["sneaker_hype", "Thrift Store $30 becomes $60."],
  ["ai_boom", "Phone Repair $45 becomes $90."],
  ["creator_fund", "Podcast $65 becomes $130."],
];
const ECONOMY_MARKETS: [MarketId, string][] = [
  ["recession", "All rent halves, rounded up to $5. Café $25 becomes $15."],
  ["hiring_season", "Upgrades cost half. A Tech Staff drops $150 to $75."],
  ["rate_hike", "Pay $50 now for each loan you have not repaid."],
  ["new_regulation", "Pay $20 now for each business you own."],
];

function Market() {
  return (
    <div className="g-page">
      <Kicker n={9}>MARKET CARDS</Kicker>
      <Title>Market cards: the economy moves</Title>
      <div className="g-nownext">
        <div className="g-slot">
          <div className="g-label">NOW · IN EFFECT</div>
          <MarketCard id="food_festival" width={108} />
        </div>
        <div className="g-slide-arrow">←</div>
        <div className="g-slot">
          <div className="g-label">NEXT · WARNING</div>
          <MarketCard id="recession" width={108} />
        </div>
        <div className="g-nn-text">
          <p>
            <b>Start of round:</b> one card sits on NOW and one on NEXT.
          </p>
          <p>
            <b>During the round:</b> the NOW card applies to every player for exactly one round.
          </p>
          <p>
            <b>End of round:</b> NEXT slides onto NOW and a new NEXT is revealed.
          </p>
          <p className="g-red">Why it matters: you see one round ahead. Buy Food before a Food Festival. Repay loans before a Rate Hike.</p>
        </div>
      </div>
      <div className="g-two">
        <MarketGroup label="ONE INDUSTRY'S RENT DOUBLES" cards={INDUSTRY_MARKETS} />
        <MarketGroup label="THE WHOLE ECONOMY SHIFTS" cards={ECONOMY_MARKETS} />
      </div>
    </div>
  );
}

function MarketGroup({ label, cards }: { label: string; cards: [MarketId, string][] }) {
  return (
    <div className="g-group">
      <div className="g-label g-group-label">{label}</div>
      <div className="g-cards4">
        {cards.map(([id, t]) => (
          <div key={id}>
            <MarketCard id={id} width={112} />
            <p>{t}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10 · Lucky and Plot Twist                                           */
/* ------------------------------------------------------------------ */

const LUCKY_NOTES = ["Collect $300 from the bank. Two copies in the deck.", "Collect $200 from the bank.", "Every rival pays you $50: $150 in a four-player game.", "Add 1 Staff free where you can upgrade, or take $50."];
const TWIST_NOTES = ["Pay $100 to the bank.", "You collect only half rent until your next turn.", "Lose 1 Staff, or pay $50 if you have none.", "Pay $25 for each Staff you own: $75 with three."];

function Surprises() {
  const lucky = LUCKY_CARDS.filter((c, i, a) => a.findIndex((x) => x.title === c.title) === i);
  return (
    <div className="g-page">
      <Kicker n={10}>LUCKY AND PLOT TWIST</Kicker>
      <Title>Lucky and Plot Twist: the surprises</Title>
      <div className="g-two">
        <div className="g-group">
          <div className="g-label g-group-label" style={{ borderColor: "#F5B800" }}>
            LUCKY · {LUCKY_CARDS.length} CARDS · 4 SPACES ON THE BOARD
          </div>
          <div className="g-cards4">
            {lucky.map((c, i) => (
              <div key={c.id}>
                <DrawCard deck="lucky" title={c.title} text={c.text} width={112} />
                <p>{LUCKY_NOTES[i]}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="g-group">
          <div className="g-label g-group-label" style={{ borderColor: "#DC2019" }}>
            PLOT TWIST · {TWIST_CARDS.length} CARDS · 2 SPACES ON THE BOARD
          </div>
          <div className="g-cards4">
            {TWIST_CARDS.map((c, i) => (
              <div key={c.id}>
                <DrawCard deck="twist" title={c.title} text={c.text} width={112} />
                <p>{TWIST_NOTES[i]}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="g-three">
        <Ruled title="HOW A DRAW WORKS">Land on the space, take the top card, do exactly what it says, then it goes to the bottom. The decks cycle, so every card shows up.</Ruled>
        <Ruled title="LUCK IS TILTED TO GOOD">Four Lucky spaces against two Plot Twists: good surprises come twice as often as bad ones. Nobody can plan for them, only recover.</Ruled>
        <Ruled title="BUILD, BUT STAY LEAN">Two of the four Plot Twists punish heavy Staff: Cofounder Quit and Tax Season. Keep a cash buffer so a bad card is a setback, not a spiral.</Ruled>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11 · Small pieces                                                   */
/* ------------------------------------------------------------------ */

function SmallPieces() {
  const ways = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  return (
    <div className="g-page">
      <Kicker n={11}>DICE, PAWNS, ROUND MARKER, SCORE</Kicker>
      <Title>The small pieces that run the game</Title>
      <div className="g-quad">
        <div className="g-q">
          <h3>TWO DICE · MOVE THE TOTAL</h3>
          <div className="g-dice-row">
            <Pips n={3} />
            <Pips n={4} />
            <span className="g-eq">= 7 spaces</span>
          </div>
          <div className="g-label">7 IS THE MOST COMMON TOTAL, 2 AND 12 THE RAREST (WAYS OUT OF 36)</div>
          <div className="g-dist">
            {ways.map((w, i) => (
              <div key={i}>
                <i style={{ height: w * 7, background: i === 5 ? "#DC2019" : "#1B221F", animationDelay: `${i * 40}ms` }} />
                <span style={{ color: i === 5 ? "#DC2019" : undefined }}>{i + 2}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="g-q">
          <h3>YOUR PAWN AND TOKENS</h3>
          <div className="g-pawn-row">
            {PLAYER_COLORS.map((c, i) => (
              <span key={c.id} className="g-pawn" style={{ background: c.hex }}>
                P{i + 1}
              </span>
            ))}
            <Token kind="TAKEOVER" size={44} />
            <Token kind="B" size={38} />
            <Token kind="S" size={38} />
          </div>
          <p>One colour per player: blue, red, green and amber. Each player has 1 pawn, 1 Takeover, and Staff and Branch markers for their businesses.</p>
          <p>
            <b>The pawn</b> shows where you stand on the board. <b>Staff and Branch</b> show as badges on your spaces so everyone can see your rent. <b>The Takeover</b> can be used once per game, so keep it for the right deal.
          </p>
        </div>
        <div className="g-q">
          <h3>ROUND MARKER</h3>
          <div className="g-ring-row">
            <span className="g-ring" />
            <p>A marker that sits on the 1–12 tracker in the middle of the board.</p>
          </div>
          <p>When everyone has had a turn, it moves one step and NEXT slides onto NOW. It tells the table how many rounds are left, which is how you decide when to stop building and start cashing in. When it moves past 12, the game ends.</p>
        </div>
        <div className="g-q">
          <h3>SCORE SHEET</h3>
          <div className="g-score-row">
            <ScoreSheet />
            <div>
              <p>
                <b>All game:</b> the players table shows each player's cash, businesses and company value.
              </p>
              <p>
                <b>After round 12:</b> cash, plus business prices, plus money spent on upgrades, minus loans owed.
              </p>
              <p className="g-red">The highest company value wins.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 12 · One turn, every piece                                          */
/* ------------------------------------------------------------------ */

function Example() {
  return (
    <div className="g-page">
      <Kicker n={12}>ONE TURN, EVERY PIECE</Kicker>
      <Title>Watch the pieces work together</Title>
      <p className="g-sub">Round 6 of a simulated four-player game. Tara plays the Differentiator strategy.</p>
      <div className="g-steps">
        <div className="g-step">
          <div className="g-label">1 · ROUND OPENS</div>
          <div className="g-step-art">
            <MarketCard id="new_regulation" width={84} />
            <MarketCard id="rate_hike" width={84} />
          </div>
          <p>New Regulation is on NOW: pay $20 per business. Tara owns two, so she pays $40. Rate Hike waits on NEXT.</p>
        </div>
        <div className="g-step">
          <div className="g-label">2 · ROLL AND MOVE</div>
          <div className="g-step-art">
            <Pips n={2} size={46} />
            <Pips n={3} size={46} />
            <img src={CARD_ART.coworking} alt="" className="g-step-tile" />
          </div>
          <p>2 + 3 = 5. Her pawn walks five spaces and lands on CO-WORKING, which grants an extra boss move.</p>
        </div>
        <div className="g-step">
          <div className="g-label">3 · BOSS MOVE: TAKEOVER</div>
          <div className="g-step-art">
            <BusinessCard id="cafe" width={84} />
            <Token kind="TAKEOVER" size={38} />
          </div>
          <p>She owns Tea Stall and Burger Cart (Food) and Max's Café has no Staff. She pays Max $240, double the $120 price, and takes the card.</p>
        </div>
        <div className="g-step">
          <div className="g-label">4 · BOSS MOVE: UPGRADE</div>
          <div className="g-step-art">
            <Token kind="S" size={56} />
            <span className="g-rise">
              $25
              <br />↓<br />
              $75
            </span>
          </div>
          <p>Her second boss move places a Staff on Café for $50. Rent rises to $75, plus $30 from her strategy card: $105 per visitor.</p>
        </div>
        <div className="g-step">
          <div className="g-label">5 · ROUND ENDS</div>
          <div className="g-step-art">
            <span className="g-ring" />
            <span className="g-big">6 → 7</span>
          </div>
          <p>Cash: $1,530 − $40 − $240 − $50 = $1,200. Rate Hike moves to NOW and the round marker steps to 7.</p>
        </div>
      </div>
      <div className="g-win">
        <div className="g-win-label">AFTER ROUND 12 · COMPANY VALUE DECIDES THE WINNER · TARA'S TOTAL FROM THE SIMULATION</div>
        <div className="g-win-row">
          <div>
            <span>CASH</span>
            <b>$2,155</b>
          </div>
          <em>+</em>
          <div>
            <span>BUSINESS PRICES</span>
            <b>$300</b>
          </div>
          <em>+</em>
          <div>
            <span>MONEY SPENT ON UPGRADES</span>
            <b>$175</b>
          </div>
          <em>−</em>
          <div>
            <span>LOANS OWED</span>
            <b>$0</b>
          </div>
          <em>=</em>
          <div className="total">
            <span>COMPANY VALUE</span>
            <b>$2,630</b>
          </div>
        </div>
        <p>Cash and upgrades add up dollar for dollar. A business counts at its printed price, so a takeover pays you in rent, not in points.</p>
      </div>
    </div>
  );
}
