import {
  AUDIT_BURNOUT_SKIP,
  BOARD_SIZE,
  BUSINESSES,
  BUSINESS_BY_ID,
  BUSINESSES_FOR_STAFF,
  COST_LEADER_DISCOUNT,
  DIFFERENTIATOR_BONUS,
  DIVERSIFIER_BONUS,
  INDUSTRIES,
  INDUSTRY_META,
  LUCKY_CARDS,
  LOAN_PRINCIPAL,
  LOAN_REPAY,
  MARKET_CARDS,
  MAX_LOANS,
  NICHE_BONUS,
  PLAYER_COLORS,
  RATE_HIKE_EXTRA,
  ROUNDS,
  SPACES,
  STAFF_FOR_BRANCH,
  STARTING_CASH,
  START_BONUS,
  STRATEGY_ORDER,
  STRATEGIES,
  TWIST_CARDS,
  REGULATION_FEE,
  type Industry,
  type MarketId,
  type StrategyId,
} from "./data";
import { CALIBRATED_ROLLS, REFERENCE_SEED, hashSeed, rollDie, shuffle } from "./rng";
import type {
  GameState,
  LastRoll,
  LogKind,
  OwnedBusiness,
  Player,
  PlayerId,
} from "./types";

/* ------------------------------------------------------------------ */
/* Bootstrap                                                           */
/* ------------------------------------------------------------------ */

export interface SetupPlayer {
  name: string;
  color?: string;
  isBot?: boolean;
  strategy?: StrategyId;
  nicheIndustry?: Industry | null;
}

export function createGame(names: string[] | SetupPlayer[], seed = REFERENCE_SEED): GameState {
  if (names.length < 2 || names.length > 4) throw new Error("HUSTLE needs 2 to 4 players.");
  const setup: SetupPlayer[] = names.map((n, i) =>
    typeof n === "string"
      ? { name: n, color: PLAYER_COLORS[i].id, isBot: false }
      : { ...n, color: n.color ?? PLAYER_COLORS[i].id },
  );
  const taken = new Set(setup.map((p) => p.color));
  setup.forEach((p, i) => {
    if (taken.has(p.color!) && setup.findIndex((q) => q.color === p.color) !== i) {
      p.color = PLAYER_COLORS.find((c) => !taken.has(c.id))?.id ?? PLAYER_COLORS[i].id;
      taken.add(p.color);
    }
  });

  let rngState = hashSeed(seed);
  const [marketDeck, s1] = shuffle([...MARKET_CARDS.map((c) => c.id)], rngState);
  const [luckyDeck, s2] = shuffle([...LUCKY_CARDS.map((_, i) => i)], s1);
  const [twistDeck, s3] = shuffle([...TWIST_CARDS.map((_, i) => i)], s2);
  const [strategyDeck, s4] = shuffle([...STRATEGY_ORDER], s3);
  rngState = s4;

  const players: Player[] = setup.map((p, i) => ({
    id: `p${i + 1}`,
    name: p.name.trim() || `Founder ${i + 1}`,
    color: p.color!,
    isBot: p.isBot ?? false,
    strategy: p.strategy ?? strategyDeck[i % strategyDeck.length],
    nicheIndustry: null,
    cash: STARTING_CASH,
    position: 0,
    loans: [],
    upgradeSpend: 0,
    takeoversUsed: 0,
    skipTurns: 0,
    buyOffer: null,
    bossMovesGranted: 0,
    bossMovesUsed: 0,
    halfRent: false,
  }));

  const [now, ...remaining] = marketDeck;
  const state: GameState = {
    seed,
    rngState,
    phase: "waiting_roll",
    round: 1,
    currentPlayerId: players[0].id,
    players,
    owned: {},
    now: now as MarketId,
    next: remaining[0] as MarketId,
    marketDeck: [...remaining.slice(1), remaining[0]],
    luckyDeck,
    twistDeck,
    lastRoll: null,
    lastCard: null,
    log: [],
    logCounter: 1,
    pending: null,
    winnerIds: [],
  };

  const niche = players.find((p) => p.strategy === "niche");
  if (niche) {
    niche.nicheIndustry = setup.find((_, i) => players[i].id === niche.id)?.nicheIndustry ?? null;
    if (!niche.nicheIndustry) state.pending = { kind: "niche", playerId: niche.id };
  }

  log(state, null, "info", `${marketCard(state.now).name} is live. Round 1 begins.`);
  return state;
}

export function clone(s: GameState): GameState {
  return structuredClone(s);
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function log(s: GameState, playerId: PlayerId | null, kind: LogKind, text: string, amount?: number) {
  s.log.push({ id: s.logCounter++, round: s.round, playerId, kind, text, amount });
}

export function marketCard(id: MarketId) {
  return MARKET_CARDS.find((c) => c.id === id)!;
}

export function getPlayer(s: GameState, id: PlayerId | null | undefined): Player | undefined {
  return s.players.find((p) => p.id === id);
}

export function currentPlayer(s: GameState): Player {
  return getPlayer(s, s.currentPlayerId)!;
}

function pay(s: GameState, id: PlayerId, delta: number) {
  const p = getPlayer(s, id);
  if (p) p.cash += delta;
}

export function industriesOwned(s: GameState, id: PlayerId): Industry[] {
  const set = new Set<Industry>();
  for (const b of Object.values(s.owned)) if (b.owner === id) set.add(BUSINESS_BY_ID[b.id].industry);
  return INDUSTRIES.filter((i) => set.has(i));
}

export function businessesInIndustry(s: GameState, id: PlayerId, industry: Industry) {
  return Object.values(s.owned).filter(
    (b) => b.owner === id && BUSINESS_BY_ID[b.id].industry === industry,
  );
}

export function ownsAllInIndustry(s: GameState, id: PlayerId, industry: Industry) {
  return businessesInIndustry(s, id, industry).length === 3;
}

/* ------------------------------------------------------------------ */
/* Pricing and rent                                                    */
/* ------------------------------------------------------------------ */

export function priceFor(s: GameState, businessId: string, buyerId: PlayerId): number {
  const b = BUSINESS_BY_ID[businessId];
  return getPlayer(s, buyerId)?.strategy === "cost_leader" ? b.price - COST_LEADER_DISCOUNT : b.price;
}

/**
 * One upgrade (Staff or Branch) costs the business card's "Each upgrade $X".
 * Hiring Season halves it; Cost Leader then takes $30 off ("every buy and upgrade").
 */
export function staffCost(s: GameState, playerId: PlayerId, businessId: string): number {
  let cost = BUSINESS_BY_ID[businessId].upgrade;
  if (s.now === "hiring_season") cost = cost / 2;
  if (getPlayer(s, playerId)?.strategy === "cost_leader") cost = Math.max(0, cost - COST_LEADER_DISCOUNT);
  return cost;
}

/** Rent tier index: 0 base, 1..3 Staff, 4 Branch. */
export function rentTier(owned: OwnedBusiness): number {
  return owned.branch ? 4 : Math.min(owned.staff, 3);
}

const BOOSTED: Partial<Record<MarketId, Industry>> = {
  food_festival: "food",
  sneaker_hype: "fashion",
  ai_boom: "tech",
  creator_fund: "media",
};

export function rentBreakdown(s: GameState, businessId: string) {
  const b = BUSINESS_BY_ID[businessId];
  const owned = s.owned[businessId];
  const lines: { label: string; value: number }[] = [];
  if (!owned) return { total: b.rent[0], lines: [{ label: "Base rent", value: b.rent[0] }] };

  const tier = rentTier(owned);
  lines.push({
    label: tier === 0 ? "Base rent" : tier === 4 ? "With Branch" : `With ${tier} Staff`,
    value: b.rent[tier],
  });

  const owner = getPlayer(s, owned.owner)!;
  let rent = b.rent[tier];

  if (ownsAllInIndustry(s, owned.owner, b.industry)) {
    rent *= 2;
    lines.push({ label: `Owns all ${INDUSTRY_META[b.industry].name}`, value: rent });
  }
  if (BOOSTED[s.now] === b.industry) {
    rent *= 2;
    lines.push({ label: `${marketCard(s.now).name}`, value: rent });
  }
  if (s.now === "recession") {
    rent = Math.max(5, Math.ceil(rent / 2 / 5) * 5);
    lines.push({ label: "Recession", value: rent });
  }
  if (owner.strategy === "differentiator") {
    rent += DIFFERENTIATOR_BONUS;
    lines.push({ label: "Differentiator", value: rent });
  }
  if (owner.strategy === "niche" && owner.nicheIndustry === b.industry) {
    rent += NICHE_BONUS;
    lines.push({ label: "Niche Focus", value: rent });
  }
  if (owner.halfRent) {
    rent = Math.max(5, Math.ceil(rent / 2 / 5) * 5);
    lines.push({ label: "Bad Review", value: rent });
  }
  return { total: rent, lines };
}

/** Printed loans always repay the flat $400 (Rate Hike is a one-off charge, see applyMarket). */
export function loanRepayFor(_s: GameState): number {
  return LOAN_REPAY;
}

/**
 * Rate Hike ("pay $50 now for each unpaid loan") is charged once, when the
 * card becomes NOW, to every player still holding a loan.
 */
export function applyRateHike(s: GameState) {
  if (s.now !== "rate_hike") return;
  for (const p of s.players) {
    const unpaid = p.loans.length;
    if (!unpaid) continue;
    const fee = unpaid * RATE_HIKE_EXTRA;
    pay(s, p.id, -fee);
    log(s, p.id, "market", `Rate Hike: ${p.name} pays $${RATE_HIKE_EXTRA} × ${unpaid} unpaid loan${unpaid > 1 ? "s" : ""} = −$${fee}.`, -fee);
  }
}

/** New Regulation: $20 per business owned, charged when the card becomes NOW. */
export function applyRegulation(s: GameState) {
  if (s.now !== "new_regulation") return;
  for (const p of s.players) {
    const count = Object.values(s.owned).filter((b) => b.owner === p.id).length;
    if (!count) continue;
    const fee = count * REGULATION_FEE;
    pay(s, p.id, -fee);
    log(s, p.id, "market", `New Regulation: ${p.name} pays $${REGULATION_FEE} × ${count} business${count > 1 ? "es" : ""} = −$${fee}.`, -fee);
  }
}

/* ------------------------------------------------------------------ */
/* Boss move legality                                                  */
/* ------------------------------------------------------------------ */

export function hireBlocked(s: GameState, businessId: string, playerId: PlayerId): string | null {
  const own = s.owned[businessId];
  if (!own || own.owner !== playerId) return "You don't own this business.";
  if (own.branch) return "A Branch already runs this business.";
  if (own.staff >= 3) return "All three Staff are hired — open a Branch next.";
  const industry = BUSINESS_BY_ID[businessId].industry;
  if (businessesInIndustry(s, playerId, industry).length < BUSINESSES_FOR_STAFF)
    return `Hire Staff once you own ${BUSINESSES_FOR_STAFF} ${INDUSTRY_META[industry].name} businesses.`;
  const cost = staffCost(s, playerId, businessId);
  if (getPlayer(s, playerId)!.cash < cost) return `Needs $${cost}.`;
  return null;
}

export function branchBlocked(s: GameState, businessId: string, playerId: PlayerId): string | null {
  const own = s.owned[businessId];
  if (!own || own.owner !== playerId) return "You don't own this business.";
  if (own.branch) return "Already has a Branch.";
  if (own.staff < STAFF_FOR_BRANCH) return `A Branch needs ${STAFF_FOR_BRANCH} Staff first.`;
  const cost = staffCost(s, playerId, businessId);
  if (getPlayer(s, playerId)!.cash < cost) return `Needs $${cost}.`;
  return null;
}

export function takeoverBlocked(s: GameState, businessId: string, playerId: PlayerId): string | null {
  const own = s.owned[businessId];
  if (!own) return "Nobody owns this yet — buy it instead.";
  if (own.owner === playerId) return "You already own it.";
  if (own.staff > 0 || own.branch) return "Can't take over: the owner has Staff there.";
  const industry = BUSINESS_BY_ID[businessId].industry;
  if (businessesInIndustry(s, playerId, industry).length === 0)
    return `Takeovers must be in your own industry (${INDUSTRY_META[industry].name}).`;
  if (getPlayer(s, playerId)!.takeoversUsed >= 1) return "Your one Takeover is already used.";
  const cost = BUSINESS_BY_ID[businessId].price * 2;
  if (getPlayer(s, playerId)!.cash < cost) return `Needs $${cost}.`;
  return null;
}

export function loanBlocked(s: GameState, playerId: PlayerId): string | null {
  if (getPlayer(s, playerId)!.loans.length >= MAX_LOANS) return `You already hold ${MAX_LOANS} loans.`;
  return null;
}

export interface BossOption {
  id: string;
  kind: "buy" | "staff" | "branch" | "takeover" | "loan" | "repay" | "sell" | "deal";
  businessId?: string;
  label: string;
  detail: string;
  enabled: boolean;
  reason?: string;
  cost?: number;
}

export function bossOptions(s: GameState, playerId: PlayerId): BossOption[] {
  const p = getPlayer(s, playerId)!;
  const out: BossOption[] = [];

  if (p.buyOffer) {
    const b = BUSINESS_BY_ID[p.buyOffer];
    const cost = priceFor(s, p.buyOffer, playerId);
    out.push({
      id: `buy:${b.id}`,
      kind: "buy",
      businessId: b.id,
      label: `Buy ${b.name}`,
      detail: `${INDUSTRY_META[b.industry].name} · $${cost}`,
      cost,
      enabled: p.cash >= cost,
      reason: p.cash >= cost ? undefined : `Needs $${cost}.`,
    });
  }

  for (const b of BUSINESSES) {
    const own = s.owned[b.id];
    if (!own) {
      // Buying only happens on the space you land on (offered above).
      continue;
    }
    if (own.owner !== playerId) {
      const reason = takeoverBlocked(s, b.id, playerId);
      out.push({
        id: `takeover:${b.id}`,
        kind: "takeover",
        businessId: b.id,
        label: `Take over ${b.name}`,
        detail: `${getPlayer(s, own.owner)?.name} · $${b.price * 2}`,
        cost: b.price * 2,
        enabled: !reason,
        reason: reason ?? undefined,
      });
      continue;
    }
    if (!own.branch && own.staff < 3) {
      const reason = hireBlocked(s, b.id, playerId);
      out.push({
        id: `staff:${b.id}`,
        kind: "staff",
        businessId: b.id,
        label: `Hire Staff · ${b.name}`,
        detail: `${own.staff} → ${own.staff + 1} Staff · $${staffCost(s, playerId, b.id)}`,
        cost: staffCost(s, playerId, b.id),
        enabled: !reason,
        reason: reason ?? undefined,
      });
    } else if (!own.branch) {
      const reason = branchBlocked(s, b.id, playerId);
      out.push({
        id: `branch:${b.id}`,
        kind: "branch",
        businessId: b.id,
        label: `Open Branch · ${b.name}`,
        detail: `Rent jumps to the Branch tier · $${staffCost(s, playerId, b.id)}`,
        cost: staffCost(s, playerId, b.id),
        enabled: !reason,
        reason: reason ?? undefined,
      });
    }
  }

  const loanReason = loanBlocked(s, playerId);
  out.push({
    id: "loan",
    kind: "loan",
    label: "Take a loan",
    detail: `+$${LOAN_PRINCIPAL} now, repay $${loanRepayFor(s)}`,
    enabled: !loanReason,
    reason: loanReason ?? undefined,
  });

  for (const loan of p.loans) {
    out.push({
      id: `repay:${loan.id}`,
      kind: "repay",
      label: "Repay a loan",
      detail: `$${loan.repay} to clear it`,
      cost: loan.repay,
      enabled: p.cash >= loan.repay,
      reason: p.cash >= loan.repay ? undefined : `Needs $${loan.repay}.`,
    });
  }

  out.push({
    id: "deal",
    kind: "deal",
    label: "Deal with a rival",
    detail: "Agree a trade out loud, then log it here",
    enabled: true,
  });

  return out;
}

export function bossMovesLeft(s: GameState): number {
  const p = currentPlayer(s);
  return Math.max(0, p.bossMovesGranted - p.bossMovesUsed);
}

/* ------------------------------------------------------------------ */
/* Rolling and resolving spaces                                        */
/* ------------------------------------------------------------------ */

export type Result = { ok: true } | { ok: false; error: string };
const ok: Result = { ok: true };
const fail = (error: string): Result => ({ ok: false, error });

export function canRoll(s: GameState): string | null {
  if (s.pending) return "Choose your Niche industry first.";
  if (s.phase === "game_over") return "The game is over.";
  if (s.phase === "resolve") return "Finish your purchase decision first.";
  if (s.phase === "boss_move") return "Take your boss move, or pass.";
  return null;
}

export function roll(s: GameState): Result {
  const blocked = canRoll(s);
  if (blocked) return fail(blocked);
  const p = currentPlayer(s);

  if (p.skipTurns > 0) {
    p.skipTurns -= 1;
    log(s, p.id, "skip", `${p.name} sits this turn out.`);
    advanceTurn(s);
    return ok;
  }

  const [a, b, nextState] = nextRoll(s);
  const total = a + b;
  s.rngState = nextState;

  const last: LastRoll = {
    a,
    b,
    total,
    from: p.position,
    to: (p.position + total) % BOARD_SIZE,
    passedStart: p.position + total >= BOARD_SIZE,
  };
  s.lastRoll = last;
  p.position = last.to;
  s.phase = "resolve";

  log(s, p.id, "roll", `${p.name} rolls ${a} + ${b} = ${total} and lands on ${SPACES[last.to].label}.`);

  // Arriving on START pays once; passing through it also pays once.
  if (last.passedStart) collectStart(s, p, last.to === 0 ? "lands on START" : "passes START");
  else if (last.to === 0) collectStart(s, p, "lands on START");

  resolveSpace(s, p);
  return ok;
}

function nextRoll(s: GameState): [number, number, number] {
  // Reference game: fixed totals keep the demo reproducible on any machine.
  if (s.seed === REFERENCE_SEED && CALIBRATED_ROLLS.length) {
    const used = s.log.filter((l) => l.kind === "roll").length;
    if (used < CALIBRATED_ROLLS.length) {
      const total = CALIBRATED_ROLLS[used];
      // Split the fixed total into two faces; the rng picks which way round.
      const lo = Math.max(1, total - 6);
      const hi = Math.min(6, total - 1);
      const [v, st] = rollDie(s.rngState);
      const a = lo + ((v - 1) % (hi - lo + 1));
      return [a, total - a, st];
    }
  }
  const [a, s1] = rollDie(s.rngState);
  const [b, s2] = rollDie(s1);
  return [a, b, s2];
}

function collectStart(s: GameState, p: Player, why: string) {
  pay(s, p.id, START_BONUS);
  log(s, p.id, "info", `${p.name} ${why}: +$${START_BONUS}.`, START_BONUS);
  if (p.strategy === "diversifier") {
    const count = industriesOwned(s, p.id).length;
    const extra = count * DIVERSIFIER_BONUS;
    if (extra > 0) {
      pay(s, p.id, extra);
      log(s, p.id, "info", `Diversifier: +$${DIVERSIFIER_BONUS} × ${count} industries = +$${extra}.`, extra);
    }
  }
}

function resolveSpace(s: GameState, p: Player) {
  const space = SPACES[p.position];

  switch (space.type) {
    case "start":
    case "burnout":
      log(s, p.id, "info", space.type === "burnout" ? `${p.name} is at Burnout — just visiting.` : `${p.name} is at START.`);
      return startBossPhase(s, 1);

    case "coworking":
      log(s, p.id, "info", `Co-working: ${p.name} gets an extra boss move this turn.`);
      return startBossPhase(s, 2);

    case "audit": {
      const burnout = SPACES.findIndex((x) => x.type === "burnout");
      p.position = burnout;
      p.skipTurns += AUDIT_BURNOUT_SKIP;
      log(s, p.id, "info", `Audit! ${p.name} is sent to Burnout and skips the next turn.`);
      return startBossPhase(s, 1);
    }

    case "office_rent":
    case "tax": {
      const fee = space.fee!;
      let cost = fee;
      if (p.strategy === "cost_leader") {
        cost = Math.max(0, fee - COST_LEADER_DISCOUNT);
        log(s, p.id, "fee", `${space.label}: $${fee} − $${COST_LEADER_DISCOUNT} (Cost Leader) = −$${cost}.`, -cost);
      } else {
        log(s, p.id, "fee", `${space.label}: −$${cost}.`, -cost);
      }
      pay(s, p.id, -cost);
      return startBossPhase(s, 1);
    }

    case "lucky": {
      const idx = s.luckyDeck[0] % LUCKY_CARDS.length;
      s.luckyDeck = [...s.luckyDeck.slice(1), s.luckyDeck[0]];
      drawLucky(s, p, idx);
      return startBossPhase(s, 1);
    }

    case "plot_twist": {
      const idx = s.twistDeck[0] % TWIST_CARDS.length;
      s.twistDeck = [...s.twistDeck.slice(1), s.twistDeck[0]];
      drawTwist(s, p, idx);
      return startBossPhase(s, 1);
    }

    case "business":
      return resolveBusiness(s, p, space.business!);
  }
}

/** Where a free Staff (Free Intern) would do the most good, or null. */
function bestUpgradeTarget(s: GameState, p: Player): string | null {
  const options = Object.values(s.owned)
    .filter((b) => b.owner === p.id && !b.branch && b.staff < 3)
    .filter((b) => businessesInIndustry(s, p.id, BUSINESS_BY_ID[b.id].industry).length >= BUSINESSES_FOR_STAFF)
    .sort((x, y) => {
      const bx = BUSINESS_BY_ID[x.id];
      const by = BUSINESS_BY_ID[y.id];
      return by.rent[y.staff + 1] - by.rent[y.staff] - (bx.rent[x.staff + 1] - bx.rent[x.staff]);
    });
  return options[0]?.id ?? null;
}

function drawLucky(s: GameState, p: Player, idx: number) {
  const card = LUCKY_CARDS[idx];
  const before = p.cash;
  let outcome = "";
  switch (card.effect) {
    case "cash":
      pay(s, p.id, card.amount);
      outcome = `${p.name} collects $${card.amount}.`;
      break;
    case "brand_deal": {
      let total = 0;
      for (const o of s.players) {
        if (o.id === p.id) continue;
        pay(s, o.id, -card.amount);
        total += card.amount;
      }
      pay(s, p.id, total);
      outcome = `Every rival pays ${p.name} $${card.amount}: +$${total}.`;
      break;
    }
    case "free_intern": {
      const target = bestUpgradeTarget(s, p);
      if (target) {
        s.owned[target].staff += 1;
        outcome = `${p.name} adds a free Staff at ${BUSINESS_BY_ID[target].name}.`;
      } else {
        pay(s, p.id, card.amount);
        outcome = `No business to upgrade, so ${p.name} collects $${card.amount}.`;
      }
      break;
    }
  }
  const delta = p.cash - before;
  s.lastCard = { deck: "lucky", cardId: card.id, title: card.title, text: card.text, playerId: p.id, delta, outcome };
  log(s, p.id, "card", `Lucky — ${card.title}: ${outcome}`, delta || undefined);
}

function drawTwist(s: GameState, p: Player, idx: number) {
  const card = TWIST_CARDS[idx];
  const before = p.cash;
  let outcome = "";
  switch (card.effect) {
    case "cash":
      pay(s, p.id, -card.amount);
      outcome = `${p.name} pays $${card.amount}.`;
      break;
    case "bad_review":
      p.halfRent = true;
      outcome = `${p.name} collects half rent until their next turn.`;
      break;
    case "cofounder_quit": {
      const staffed = Object.values(s.owned)
        .filter((b) => b.owner === p.id && b.staff > 0 && !b.branch)
        .sort((x, y) => BUSINESS_BY_ID[x.id].rent[x.staff] - BUSINESS_BY_ID[y.id].rent[y.staff]);
      if (staffed[0]) {
        staffed[0].staff -= 1;
        outcome = `${p.name} loses a Staff at ${BUSINESS_BY_ID[staffed[0].id].name}.`;
      } else {
        pay(s, p.id, -card.amount);
        outcome = `No Staff to lose, so ${p.name} pays $${card.amount}.`;
      }
      break;
    }
    case "tax_season": {
      const staff = Object.values(s.owned)
        .filter((b) => b.owner === p.id)
        .reduce((n, b) => n + b.staff, 0);
      const fee = staff * card.amount;
      pay(s, p.id, -fee);
      outcome = staff ? `${p.name} pays $${card.amount} × ${staff} Staff = $${fee}.` : `${p.name} has no Staff. Nothing to pay.`;
      break;
    }
  }
  const delta = p.cash - before;
  s.lastCard = { deck: "twist", cardId: card.id, title: card.title, text: card.text, playerId: p.id, delta, outcome };
  log(s, p.id, "card", `Plot Twist — ${card.title}: ${outcome}`, delta || undefined);
}

function resolveBusiness(s: GameState, p: Player, businessId: string) {
  const b = BUSINESS_BY_ID[businessId];
  const own = s.owned[businessId];

  if (!own) {
    const price = priceFor(s, businessId, p.id);
    if (p.cash >= price) {
      p.buyOffer = businessId;
      log(s, p.id, "info", `${p.name} lands on ${b.name}. Buy it for $${price}, or walk past.`);
      // Buying resolves the turn: it becomes a required boss move.
      return startBossPhase(s, 1);
    }
    log(s, p.id, "info", `${b.name} costs $${price} but ${p.name} can't afford it.`);
    return startBossPhase(s, 1);
  }

  if (own.owner === p.id) {
    log(s, p.id, "info", `${p.name} lands on their own ${b.name}. No rent.`);
    return startBossPhase(s, 1);
  }

  const { total, lines } = rentBreakdown(s, businessId);
  const owner = getPlayer(s, own.owner)!;
  pay(s, p.id, -total);
  pay(s, owner.id, total);
  log(
    s,
    p.id,
    "rent",
    `${p.name} pays ${owner.name} $${total} rent at ${b.name} — ${lines.map((l) => `${l.label} $${l.value}`).join(" · ")}.`,
    -total,
  );
  return startBossPhase(s, 1);
}

function startBossPhase(s: GameState, moves: number) {
  const p = currentPlayer(s);
  p.bossMovesGranted = moves;
  p.bossMovesUsed = 0;
  s.phase = "boss_move";
}

/* ------------------------------------------------------------------ */
/* Purchase decision after landing                                     */
/* ------------------------------------------------------------------ */

export function buyLanded(s: GameState): Result {
  const p = currentPlayer(s);
  if (!p.buyOffer) return fail("No business to buy.");
  const id = p.buyOffer;
  const cost = priceFor(s, id, p.id);
  if (p.cash < cost) return fail(`Needs $${cost}.`);
  pay(s, p.id, -cost);
  s.owned[id] = { id, owner: p.id, staff: 0, branch: false };
  log(s, p.id, "buy", `${p.name} buys ${BUSINESS_BY_ID[id].name} for $${cost}.`, -cost);
  p.buyOffer = null;
  if (s.phase !== "boss_move") startBossPhase(s, 1);
  // The landing buy consumes no boss move; the player still gets their one move.
  return ok;
}

export function walkPast(s: GameState): Result {
  const p = currentPlayer(s);
  if (!p.buyOffer) return fail("Nothing to walk past.");
  log(s, p.id, "info", `${p.name} walks past ${BUSINESS_BY_ID[p.buyOffer].name}.`);
  p.buyOffer = null;
  if (s.phase !== "boss_move") startBossPhase(s, 1);
  return ok;
}

/* ------------------------------------------------------------------ */
/* Boss moves                                                          */
/* ------------------------------------------------------------------ */

export type BossMove =
  | { kind: "buy"; businessId: string }
  | { kind: "staff"; businessId: string }
  | { kind: "branch"; businessId: string }
  | { kind: "takeover"; businessId: string }
  | { kind: "loan" }
  | { kind: "repay"; loanId: string }
  | { kind: "sell"; businessId: string }
  | { kind: "deal"; note?: string }
  | { kind: "pass" };

export function applyBossMove(s: GameState, move: BossMove): Result {
  const p = currentPlayer(s);
  if (s.phase !== "boss_move") return fail("Not in the boss move phase.");

  // A pending landing decision must be taken first.
  if (move.kind !== "pass") {
    if (move.kind === "buy" && p.buyOffer === move.businessId) {
      const res = buyLanded(s);
      if (!res.ok) return res;
      p.bossMovesUsed += 1;
      settleBossMoves(s, p);
      return ok;
    }
    if (p.buyOffer) return fail("Decide on the business you landed on first.");
  }

  if (move.kind === "pass") {
    if (p.buyOffer) {
      log(s, p.id, "info", `${p.name} walks past ${BUSINESS_BY_ID[p.buyOffer].name}.`);
      p.buyOffer = null;
    }
    log(s, p.id, "info", `${p.name} makes no other move.`);
    p.bossMovesGranted = p.bossMovesUsed = 0;
    advanceTurn(s);
    return ok;
  }

  const res = performBossMove(s, p, move);
  if (!res.ok) return res;

  p.bossMovesUsed += 1;
  settleBossMoves(s, p);
  return ok;
}

function settleBossMoves(s: GameState, p: Player) {
  if (p.bossMovesUsed >= p.bossMovesGranted) {
    p.bossMovesGranted = p.bossMovesUsed = 0;
    advanceTurn(s);
  }
}

function performBossMove(s: GameState, p: Player, move: BossMove): Result {
  switch (move.kind) {
    case "buy": {
      if (s.owned[move.businessId]) return fail("Already owned.");
      const cost = priceFor(s, move.businessId, p.id);
      if (p.cash < cost) return fail(`Needs $${cost}.`);
      pay(s, p.id, -cost);
      s.owned[move.businessId] = { id: move.businessId, owner: p.id, staff: 0, branch: false };
      log(s, p.id, "boss", `Boss move: ${p.name} buys ${BUSINESS_BY_ID[move.businessId].name} for $${cost}.`, -cost);
      return ok;
    }
    case "staff": {
      const reason = hireBlocked(s, move.businessId, p.id);
      if (reason) return fail(reason);
      const cost = staffCost(s, p.id, move.businessId);
      pay(s, p.id, -cost);
      s.owned[move.businessId].staff += 1;
      p.upgradeSpend += cost;
      log(s, p.id, "boss", `Boss move: ${p.name} hires Staff at ${BUSINESS_BY_ID[move.businessId].name} for $${cost}.`, -cost);
      return ok;
    }
    case "branch": {
      const reason = branchBlocked(s, move.businessId, p.id);
      if (reason) return fail(reason);
      const cost = staffCost(s, p.id, move.businessId);
      pay(s, p.id, -cost);
      s.owned[move.businessId].branch = true;
      p.upgradeSpend += cost;
      log(s, p.id, "boss", `Boss move: ${p.name} opens a Branch at ${BUSINESS_BY_ID[move.businessId].name} for $${cost}.`, -cost);
      return ok;
    }
    case "takeover": {
      const reason = takeoverBlocked(s, move.businessId, p.id);
      if (reason) return fail(reason);
      const cost = BUSINESS_BY_ID[move.businessId].price * 2;
      const seller = s.owned[move.businessId].owner;
      pay(s, p.id, -cost);
      pay(s, seller, cost);
      s.owned[move.businessId].owner = p.id;
      p.takeoversUsed += 1;
      p.upgradeSpend += cost;
      log(
        s,
        p.id,
        "boss",
        `Boss move: ${p.name} takes over ${BUSINESS_BY_ID[move.businessId].name} from ${getPlayer(s, seller)?.name} for $${cost}.`,
        -cost,
      );
      return ok;
    }
    case "loan": {
      const reason = loanBlocked(s, p.id);
      if (reason) return fail(reason);
      const repay = loanRepayFor(s);
      p.loans.push({ id: `loan_${p.id}_${p.loans.length + 1}_${s.logCounter}`, repay });
      pay(s, p.id, LOAN_PRINCIPAL);
      log(s, p.id, "boss", `Boss move: ${p.name} borrows $${LOAN_PRINCIPAL}, to repay $${repay}.`, LOAN_PRINCIPAL);
      return ok;
    }
    case "repay": {
      const loan = p.loans.find((l) => l.id === move.loanId);
      if (!loan) return fail("No such loan.");
      if (p.cash < loan.repay) return fail(`Needs $${loan.repay}.`);
      pay(s, p.id, -loan.repay);
      p.loans = p.loans.filter((l) => l.id !== loan.id);
      log(s, p.id, "boss", `Boss move: ${p.name} repays a loan ($${loan.repay}).`, -loan.repay);
      return ok;
    }
    case "sell": {
      const own = s.owned[move.businessId];
      if (!own || own.owner !== p.id) return fail("You don't own that.");
      const refund = BUSINESS_BY_ID[move.businessId].sell;
      pay(s, p.id, refund);
      delete s.owned[move.businessId];
      log(s, p.id, "boss", `Boss move: ${p.name} sells ${BUSINESS_BY_ID[move.businessId].name} back to the bank for $${refund}.`, refund);
      return ok;
    }
    case "deal": {
      log(s, p.id, "boss", `Boss move: ${p.name} deals${move.note ? ` — ${move.note}` : ""}.`);
      return ok;
    }
  }
  return fail("Unknown boss move.");
}

/* ------------------------------------------------------------------ */
/* Turn and round flow                                                 */
/* ------------------------------------------------------------------ */

function advanceTurn(s: GameState) {
  const idx = s.players.findIndex((x) => x.id === s.currentPlayerId);
  const nextIdx = (idx + 1) % s.players.length;

  if (nextIdx === 0) {
    s.round += 1;
    if (s.round > ROUNDS) return finishGame(s);
    s.now = s.next;
    s.next = s.marketDeck[0];
    s.marketDeck = [...s.marketDeck.slice(1), s.next];
    log(s, null, "market", `${marketCard(s.now).name} is now live: ${marketCard(s.now).text}`);
    applyRateHike(s);
    applyRegulation(s);
    log(s, null, "info", `Round ${s.round} begins. NEXT becomes NOW.`);
  }

  const next = s.players[nextIdx];
  next.halfRent = false;
  s.currentPlayerId = next.id;
  s.phase = "waiting_roll";
  s.lastRoll = null;
  s.lastCard = null;
}

function finishGame(s: GameState) {
  s.phase = "game_over";
  s.currentPlayerId = s.players[0].id;
  const scores = s.players.map((p) => ({ id: p.id, value: scoreBreakdown(s, p.id).value }));
  const best = Math.max(...scores.map((x) => x.value));
  s.winnerIds = scores.filter((x) => x.value === best).map((x) => x.id);
  const winners = s.winnerIds.map((id) => getPlayer(s, id)!.name).join(" and ");
  log(s, null, "end", `Game over after 12 rounds. ${winners} ${s.winnerIds.length > 1 ? "tie" : "wins"} with $${best.toLocaleString()}.`);
}

export function scoreBreakdown(s: GameState, playerId: PlayerId) {
  const p = getPlayer(s, playerId)!;
  const owned = Object.values(s.owned).filter((b) => b.owner === playerId);
  const businesses = owned.reduce((sum, b) => sum + BUSINESS_BY_ID[b.id].price, 0);
  const loans = p.loans.reduce((sum, l) => sum + l.repay, 0);
  const cash = Math.max(0, p.cash);
  return {
    player: p,
    cash,
    businesses,
    businessCount: owned.length,
    owned,
    upgrades: p.upgradeSpend,
    loans,
    value: cash + businesses + p.upgradeSpend - loans,
  };
}

export function companyValue(s: GameState, playerId: PlayerId): number {
  return scoreBreakdown(s, playerId).value;
}

/* ------------------------------------------------------------------ */
/* Pending choices                                                     */
/* ------------------------------------------------------------------ */

export function chooseNiche(s: GameState, industry: Industry): Result {
  if (s.pending?.kind !== "niche") return fail("No industry choice pending.");
  const p = getPlayer(s, s.pending.playerId)!;
  p.nicheIndustry = industry;
  log(s, p.id, "info", `${p.name} chooses ${INDUSTRY_META[industry].name} as their Niche Focus.`);
  s.pending = null;
  return ok;
}

export function strategyLabel(p: Player): string {
  const base = STRATEGIES[p.strategy].name;
  if (p.strategy === "niche" && p.nicheIndustry) {
    return `${base} · ${INDUSTRY_META[p.nicheIndustry].name}`;
  }
  return base;
}

/**
 * Moves the current player onto a specific space and runs its effects.
 * Exported for tests and for the "jump to space" debug button in dev.
 */
export function resolveSpaceForTest(s: GameState, index: number) {
  const p = currentPlayer(s);
  p.position = index;
  s.lastRoll = { a: 0, b: 0, total: 0, from: index, to: index, passedStart: false };
  s.phase = "resolve";
  resolveSpace(s, p);
}
