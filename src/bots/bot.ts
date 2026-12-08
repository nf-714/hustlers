import {
  BUSINESS_BY_ID,
  INDUSTRIES,
  INDUSTRY_META,
  LOAN_PRINCIPAL,
  type Industry,
} from "../engine/data";
import {
  bossMovesLeft,
  bossOptions,
  businessesInIndustry,
  canRoll,
  companyValue,
  currentPlayer,
  getPlayer,
  priceFor,
  rentBreakdown,
  takeoverBlocked,
  type BossMove,
} from "../engine/engine";
import type { GameState, Player } from "../engine/types";

/**
 * A small rule-based opponent. It plays to its Strategy card and never
 * hovers over a decision, so a demo can run without a stopwatch.
 */

const TERRITORY: Record<Player["strategy"], Industry[]> = {
  cost_leader: INDUSTRIES,
  differentiator: ["food", "fashion"],
  niche: [],
  diversifier: INDUSTRIES,
};

function targetIndustries(p: Player): Industry[] {
  if (p.strategy === "niche" && p.nicheIndustry) return [p.nicheIndustry];
  return TERRITORY[p.strategy];
}

function keepReserve(p: Player): number {
  // Differentiators and Niche players can afford to lean in; Cost Leaders hug cash.
  if (p.strategy === "cost_leader") return 250;
  if (p.strategy === "diversifier") return 180;
  return 120;
}

/** Choose whether to buy the business the bot just landed on. */
export function botWantsToBuy(s: GameState): boolean {
  const p = currentPlayer(s);
  if (!p.buyOffer) return false;
  const bid = p.buyOffer;
  const b = BUSINESS_BY_ID[bid];
  const price = priceFor(s, bid, p.id);
  if (p.cash - price < keepReserve(p)) return false;
  const territory = targetIndustries(p);
  if (territory.includes(b.industry)) return true;
  // Off-plan: only buy cheap properties when already holding a lot of cash.
  return price <= 120 && p.cash - price > keepReserve(p) + 300;
}

export function botNicheChoice(s: GameState, playerId: string): Industry {
  const p = getPlayer(s, playerId)!;
  if (p.nicheIndustry) return p.nicheIndustry;
  // Niche players pick the industry with the best price-to-rent ratio they can afford.
  const scored = INDUSTRIES.map((ind) => {
    const best = Object.values(BUSINESS_BY_ID).filter((b) => b.industry === ind);
    const avg = best.reduce((sum, b) => sum + b.price, 0) / best.length;
    const rent = best.reduce((sum, b) => sum + rentBreakdown(s, b.id).total, 0) / best.length;
    return { ind, ratio: rent / avg };
  }).sort((a, b) => b.ratio - a.ratio);
  return scored[0].ind;
}

export function botBossMove(s: GameState): BossMove {
  const p = currentPlayer(s);
  if (bossMovesLeft(s) <= 0) return { kind: "pass" };
  const options = bossOptions(s, p.id).filter((o) => o.enabled);
  const cash = p.cash;

  // 1. Repay a loan if we are comfortable, because loans cost the score twice.
  const repay = options.find((o) => o.kind === "repay" && cash - (o.cost ?? 0) > keepReserve(p) + 200);
  if (repay) {
    const loan = p.loans[0];
    if (loan) return { kind: "repay", loanId: loan.id };
  }

  // 2. Take an honest shot at a rival's unprotected business in our territory.
  const takeover = options.find((o) => o.kind === "takeover");
  if (takeover && (takeover.cost ?? 0) < cash - keepReserve(p) * 0.5) {
    return { kind: "takeover", businessId: takeover.businessId! };
  }

  // 3. Upgrade where it pays: Branch > Staff, preferring our best businesses.
  const upgrades = options
    .filter((o) => (o.kind === "staff" || o.kind === "branch") && o.businessId)
    .map((o) => ({
      o,
      value: o.kind === "branch" || o.kind === "staff" ? rentGain(s, o.businessId!, o.kind) : 0,
    }))
    .filter(({ o }) => (o.cost ?? 0) <= cash - keepReserve(p) * 0.5)
    .sort((a, b) => b.value - a.value);
  if (upgrades.length) {
    const pick = upgrades[0].o;
    return pick.kind === "branch"
      ? { kind: "branch", businessId: pick.businessId! }
      : { kind: "staff", businessId: pick.businessId! };
  }

  // 4. Buy into our territory if the dice put a good one on the table.
  const buys = options
    .filter((o) => o.kind === "buy" && o.businessId)
    .filter((o) => (o.cost ?? 0) <= cash - keepReserve(p))
    .sort((a, b) => rentGain(s, b.businessId!, "buy") * 1000 - (b.cost ?? 0) - (rentGain(s, a.businessId!, "buy") * 1000 - (a.cost ?? 0)));
  const territory = targetIndustries(p);
  const onPlan = buys.find((o) => territory.includes(BUSINESS_BY_ID[o.businessId!].industry));
  if (onPlan) return { kind: "buy", businessId: onPlan.businessId! };

  // 5. A loan only to close a Branch — never to keep buying.
  if (p.loans.length === 0 && cash < 100) {
    const branch = upgrades.find((u) => u.o.kind === "branch");
    if (branch) return { kind: "loan" };
  }

  return { kind: "pass" };
}

function rentGain(s: GameState, businessId: string, kind: "buy" | "staff" | "branch"): number {
  const b = BUSINESS_BY_ID[businessId];
  const own = s.owned[businessId];
  const industry = b.industry;
  void industry;
  const current = own ? rentBreakdown(s, businessId).total : 0;
  if (kind === "buy") return b.rent[0];
  const tier = kind === "branch" ? 4 : Math.min((own?.staff ?? 0) + 1, 3);
  return b.rent[tier] - current;
}

/** Highest-value legal actions, used to keep the bot from stalling. */
export function botSummary(s: GameState): string {
  if (s.phase === "game_over") return "Game over.";
  const p = currentPlayer(s);
  if (s.pending?.kind === "niche") return `${p.name} is choosing a niche.`;
  if (canRoll(s) === null) return `${p.name} to roll.`;
  const value = companyValue(s, p.id);
  return `${p.name} ($${value.toLocaleString()} value) is thinking.`;
}

export function botTerritories(p: Player) {
  return targetIndustries(p).map((i) => INDUSTRY_META[i].name);
}

export function botLoanHint(): string {
  return `The bot borrows up to $${LOAN_PRINCIPAL} only to open a Branch.`;
}

export { businessesInIndustry, takeoverBlocked };
