import { Fragment } from "react";
import { SPACES } from "../engine/data";
import type { DrawnCard, GameState } from "../engine/types";
import { DrawCard, MarketCard } from "./Cards";
import { NEXT_SLOT, NOW_SLOT, badgeAnchor, cellCenter, cellRect, ownedRect, pawnOffset, roundMarker } from "./geometry";
import { playerHex } from "./theme";

export interface Float {
  id: number;
  space: number;
  text: string;
  tone: "gain" | "loss" | "info";
}

interface Props {
  s: GameState;
  pawnPos: Record<string, number>;
  movingId: string | null;
  hopKey: number;
  landed: number | null;
  floats: Float[];
  target: { space: number; label: string } | null;
  reveal: DrawnCard | null;
}

export function Board({ s, pawnPos, movingId, hopKey, landed, floats, target, reveal }: Props) {
  const round = Math.min(s.round, 12);
  const marker = roundMarker(round);

  // Group pawns by the space they are shown on.
  const bySpace = new Map<number, string[]>();
  for (const p of s.players) {
    // The pawn in motion doesn't push the others around as it passes through.
    if (p.id === movingId) continue;
    const at = pawnPos[p.id] ?? p.position;
    bySpace.set(at, [...(bySpace.get(at) ?? []), p.id]);
  }

  return (
    <div className="board">
      <img className="board-img" src="board.png" alt="HUSTLE board" draggable={false} />

      <div className="market-slot" style={{ left: NOW_SLOT.x, top: NOW_SLOT.y }} key={`now-${s.now}`}>
        <MarketCard id={s.now} width={NOW_SLOT.w} rounded={4} />
      </div>
      <div className="market-slot next" style={{ left: NEXT_SLOT.x, top: NEXT_SLOT.y }} key={`next-${s.next}`}>
        <MarketCard id={s.next} width={NEXT_SLOT.w} rounded={4} />
      </div>

      <div className="round-marker" style={{ transform: `translate(${marker.x}px, ${marker.y}px)` }}>
        <span key={round}>{round}</span>
      </div>

      {/* Ownership frames, Staff and Branch badges */}
      {Object.values(s.owned).map((own) => {
        const idx = SPACES.findIndex((sp) => sp.business === own.id);
        const r = ownedRect(idx);
        const owner = s.players.find((p) => p.id === own.owner);
        const color = playerHex(owner?.color ?? "blue");
        const a = badgeAnchor(idx);
        const badges = own.branch ? ["B"] : Array.from({ length: own.staff }, () => "S");
        return (
          <Fragment key={own.id}>
            <div
              className="owned"
              key={`${own.id}-${own.owner}`}
              style={{ left: r.x, top: r.y, width: r.w, height: r.h, borderColor: color }}
            />
            {badges.length > 0 && (
              <div
                className="badges"
                style={{ left: a.x, top: a.y, flexDirection: a.dir === "row" ? "row" : "column" }}
              >
                {badges.map((b, i) => (
                  <span key={i} className={`badge${b === "B" ? " branch" : ""}`}>
                    {b}
                  </span>
                ))}
              </div>
            )}
          </Fragment>
        );
      })}

      {landed !== null && <LandedFrame space={landed} />}

      {target && <TargetFrame space={target.space} label={target.label} />}

      {/* Pawns */}
      {s.players.map((p) => {
        const at = pawnPos[p.id] ?? p.position;
        const group = bySpace.get(at) ?? [p.id];
        const off = p.id === movingId ? { dx: 0, dy: -4 } : pawnOffset(group.indexOf(p.id), group.length);
        const c = cellCenter(at);
        const color = playerHex(p.color);
        const active = s.currentPlayerId === p.id && s.phase !== "game_over";
        const moving = movingId === p.id;
        return (
          <div
            key={p.id}
            className={`pawn-pos${moving ? " moving" : ""}`}
            style={{ transform: `translate(${c.x + off.dx - 17}px, ${c.y + off.dy - 17}px)`, zIndex: active ? 6 : 5 }}
          >
            <div key={moving ? hopKey : "still"} className={`pawn${active ? " active" : ""}${moving ? " hop" : ""}`} style={{ background: color, ["--glow" as string]: `${color}59` }}>
              {p.name.slice(0, 1).toUpperCase()}
            </div>
          </div>
        );
      })}

      {/* Money chips that rise off a space */}
      {floats.map((f) => {
        const r = cellRect(f.space);
        return (
          <div key={f.id} className={`float-chip ${f.tone}`} style={{ left: r.x + r.w / 2, top: r.y + Math.min(26, r.h / 4) }}>
            {f.text}
          </div>
        );
      })}

      {reveal && <CardReveal card={reveal} />}
    </div>
  );
}

function LandedFrame({ space }: { space: number }) {
  const r = cellRect(space);
  return <div className="landed" key={space} style={{ left: r.x + 3, top: r.y + 3, width: r.w - 6, height: r.h - 6 }} />;
}

function TargetFrame({ space, label }: { space: number; label: string }) {
  const r = cellRect(space);
  return (
    <>
      <div className="target" key={`t-${space}`} style={{ left: r.x + 5, top: r.y + 4, width: r.w - 10, height: r.h - 8 }} />
      <div className="target-chip" key={`tc-${space}-${label}`} style={{ left: r.x + r.w / 2, top: r.y - 12 }}>
        {label}
      </div>
    </>
  );
}

function CardReveal({ card }: { card: DrawnCard }) {
  return (
    <div className="reveal">
      <div className="reveal-card">
        <div className="reveal-inner">
          <DrawCard deck={card.deck} title={card.title} text={card.text} width={260} />
        </div>
      </div>
      <div className="reveal-caption" style={{ color: card.deck === "lucky" ? "#FFD54A" : "#FF8A80" }}>
        DRAWN FROM THE {card.deck === "lucky" ? "LUCKY" : "PLOT TWIST"} DECK
      </div>
    </div>
  );
}

