import type { CSSProperties, ReactNode } from "react";
import { BUSINESS_BY_ID, INDUSTRY_META, MARKET_ACCENT, MARKET_BY_ID, type MarketId } from "../engine/data";
import { C, money } from "./theme";

/**
 * Card faces rebuilt from the HUSTLE Printables sheets. Every card is laid out
 * at its printed size (238 × 333) and scaled, so text stays crisp at any size.
 */
const CARD_W = 238;
const CARD_H = 333;

function Scaled({ w, children, style, className }: { w: number; children: ReactNode; style?: CSSProperties; className?: string }) {
  const k = w / CARD_W;
  return (
    <div className={className} style={{ width: w, height: CARD_H * k, position: "relative", flexShrink: 0, ...style }}>
      <div style={{ width: CARD_W, height: CARD_H, transform: `scale(${k})`, transformOrigin: "0 0", position: "absolute", inset: 0 }}>
        {children}
      </div>
    </div>
  );
}

const face: CSSProperties = {
  width: CARD_W,
  height: CARD_H,
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "22px 18px",
  textAlign: "center",
  overflow: "hidden",
};

const kicker: CSSProperties = { fontFamily: "Inter, system-ui", fontSize: 11, fontWeight: 800, letterSpacing: "0.2em", lineHeight: "14px" };
const headline: CSSProperties = { fontFamily: "Anton, Oswald, Impact, sans-serif", fontSize: 40, lineHeight: "48px", width: 200, textTransform: "uppercase" };
const body: CSSProperties = { fontFamily: "Inter, system-ui", fontSize: 16, fontWeight: 600, lineHeight: "24px", width: 190 };

export function MarketCard({ id, width = CARD_W, rounded = 6 }: { id: MarketId; width?: number; rounded?: number }) {
  const card = MARKET_BY_ID[id];
  return (
    <Scaled w={width} className="print-card" style={{ borderRadius: rounded, overflow: "hidden" }}>
      <div style={{ ...face, background: "#fff", color: C.cardInk }}>
        <div style={kicker}>MARKET</div>
        <div style={{ ...headline, fontSize: 42, lineHeight: "50px" }}>{card.name}</div>
        <div style={{ width: 48, height: 8, background: MARKET_ACCENT[id], flexShrink: 0 }} />
        <div style={body}>{card.text}</div>
        <div style={{ fontFamily: "Inter, system-ui", fontSize: 11, lineHeight: "14px", color: "#666" }}>Lasts one round</div>
      </div>
    </Scaled>
  );
}

const STAR = "M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z";
const BOLT = "M13 2L4 14h6l-1 8 10-13h-6z";

export function DrawCard({ deck, title, text, width = CARD_W }: { deck: "lucky" | "twist"; title: string; text: string; width?: number }) {
  const lucky = deck === "lucky";
  const ink = lucky ? C.cardInk : "#fff";
  return (
    <Scaled w={width} className="print-card" style={{ borderRadius: 14, overflow: "hidden" }}>
      <div style={{ ...face, background: lucky ? C.lucky : C.twist, color: ink }}>
        <div style={kicker}>{lucky ? "LUCKY" : "PLOT TWIST"}</div>
        <div style={headline}>{title}</div>
        <div style={body}>{text}</div>
        <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden>
          <path d={lucky ? STAR : BOLT} fill={ink} />
        </svg>
      </div>
    </Scaled>
  );
}

/** The back of a Lucky / Plot Twist card, used for the flip. */
export function CardBack({ deck, width = CARD_W }: { deck: "lucky" | "twist"; width?: number }) {
  const lucky = deck === "lucky";
  return (
    <Scaled w={width} style={{ borderRadius: 14, overflow: "hidden" }}>
      <div
        style={{
          ...face,
          justifyContent: "center",
          gap: 18,
          background: lucky ? C.lucky : C.twist,
          color: lucky ? C.cardInk : "#fff",
          backgroundImage: "repeating-linear-gradient(45deg, rgba(0,0,0,.06) 0 10px, transparent 10px 20px)",
        }}
      >
        <svg width="64" height="64" viewBox="0 0 24 24" aria-hidden>
          <path d={lucky ? STAR : BOLT} fill={lucky ? C.cardInk : "#fff"} />
        </svg>
        <div style={{ ...headline, fontSize: 34 }}>HUSTLE</div>
      </div>
    </Scaled>
  );
}

export function BusinessCard({ id, width = CARD_W }: { id: string; width?: number }) {
  const b = BUSINESS_BY_ID[id];
  const ind = INDUSTRY_META[b.industry];
  const rows: [string, number][] = [
    ["Price", b.price],
    ["Rent", b.rent[0]],
    ["With 1 Staff", b.rent[1]],
    ["With 2 Staff", b.rent[2]],
    ["With 3 Staff", b.rent[3]],
    ["With Branch", b.rent[4]],
  ];
  return (
    <Scaled w={width} className="print-card" style={{ borderRadius: 10, overflow: "hidden", boxShadow: `0 0 0 1px ${C.border}` }}>
      <div style={{ width: CARD_W, height: CARD_H, background: "#fff", display: "flex", flexDirection: "column", fontFamily: "Inter, system-ui" }}>
        <div
          style={{
            background: ind.color,
            color: b.industry === "food" ? C.cardInk : "#fff",
            height: 92,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
          }}
        >
          <div style={kicker}>{ind.name.toUpperCase()}</div>
          <div style={{ ...headline, fontSize: 26, lineHeight: "30px", width: "auto" }}>{b.name}</div>
        </div>
        <div style={{ padding: "10px 16px 6px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-around" }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, lineHeight: "18px", color: C.cardInk }}>
              <span>{k}</span>
              <b>{money(v)}</b>
            </div>
          ))}
        </div>
        <div style={{ borderTop: `1px solid ${C.line}`, padding: "8px 0 10px", textAlign: "center", fontSize: 10.5, lineHeight: "15px", color: C.cardInk }}>
          Each upgrade {money(b.upgrade)}
          <br />
          Sell back to bank {money(b.sell)}
        </div>
      </div>
    </Scaled>
  );
}
