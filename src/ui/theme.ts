import { INDUSTRY_META, PLAYER_COLORS, type StrategyId } from "../engine/data";
import type { Player } from "../engine/types";

/** Colours lifted from the HUSTLE App UI (MVP) page in Paper. */
export const C = {
  ink: "#0B0B16",
  muted: "#4A4F5C",
  faint: "#8A90A0",
  line: "#EEF0F4",
  border: "#D5D9E2",
  panel: "#EEF0F4",
  blue: "#1250D0",
  navy: "#0C1F4E",
  gain: "#1E8E5A",
  gainBg: "#E3F4EB",
  loss: "#C9333A",
  lossBg: "#FDE7E8",
  lucky: "#FFC93C",
  twist: "#E0201B",
  cardInk: "#16201C",
};

export function playerHex(color: string) {
  return PLAYER_COLORS.find((c) => c.id === color)?.hex ?? C.blue;
}

export function playerTint(color: string) {
  return PLAYER_COLORS.find((c) => c.id === color)?.tint ?? "#E8EFFD";
}

/** Strategy copy as written on the setup screen. */
export const STRATEGY_COPY: Record<StrategyId, { name: string; perk: string; card: string }> = {
  differentiator: { name: "Differentiator", perk: "+$30 on every rent you collect", card: "cards/strategy-differentiator.png" },
  cost_leader: { name: "Cost Leader", perk: "$30 off every buy and upgrade", card: "cards/strategy-cost-leader.png" },
  niche: { name: "Niche", perk: "+$60 rent in one industry", card: "cards/strategy-niche.png" },
  diversifier: { name: "Diversifier", perk: "+$40 at START per industry owned", card: "cards/strategy-diversifier.png" },
};

export function strategyShort(p: Player) {
  const name = STRATEGY_COPY[p.strategy].name;
  if (p.strategy === "niche" && p.nicheIndustry) return `${name} · ${INDUSTRY_META[p.nicheIndustry].name}`;
  return name;
}

export function money(n: number, sign = false) {
  const abs = `$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
  if (n < 0) return `−${abs}`;
  return sign ? `+${abs}` : abs;
}
