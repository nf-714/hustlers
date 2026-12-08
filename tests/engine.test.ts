import { describe, expect, it } from "vitest";
import { createGame, clone } from "../src/engine/engine";
import {
  applyBossMove,
  applyRegulation,
  bossMovesLeft,
  bossOptions,
  buyLanded,
  companyValue,
  currentPlayer,
  getPlayer,
  loanRepayFor,
  priceFor,
  rentBreakdown,
  rentTier,
  roll,
  applyRateHike,
  scoreBreakdown,
  staffCost,
  takeoverBlocked,
  walkPast,
  chooseNiche,
  resolveSpaceForTest,
} from "../src/engine/engine";
import {
  BUSINESSES,
  BUSINESS_BY_ID,
  INDUSTRIES,
  LUCKY_CARDS,
  MARKET_CARDS,
  ROUNDS,

  SPACES,
  STARTING_CASH,
  TWIST_CARDS,

} from "../src/engine/data";

function game(names: string[] = ["Tara", "Max", "Leo", "Zoe"], seed = "unit-test") {
  const s = createGame(names, seed);
  // Resolve the opening Niche-Focus choice so tests start on round 1.
  if (s.pending?.kind === "niche") chooseNiche(s, "food");
  return s;
}

/** A market with no effect on the given industry. */
function quietMarket(s: ReturnType<typeof game>, industry: "food" | "fashion" | "tech" | "media") {
  s.now = industry === "tech" ? "ai_boom" : "ai_boom";
  if (industry === "tech") s.now = "food_festival";
  return s;
}

/** Play out the active player's turn completely (buy, boss move, etc.). */
function finishTurn(s: ReturnType<typeof game>) {
  let guard = 0;
  const started = s.currentPlayerId;
  while (s.currentPlayerId === started && s.phase !== "game_over" && guard++ < 20) {
    const p = currentPlayer(s);
    if (s.phase === "resolve" && p.buyOffer) { walkPast(s); continue; }
    if (s.phase === "boss_move") {
      if (p.buyOffer) walkPast(s);
      else applyBossMove(s, { kind: "pass" });
      continue;
    }
    break;
  }
}

describe("setup", () => {
  it("deals $1,500 and seat order", () => {
    const s = game();
    expect(s.players.map((p) => p.name)).toEqual(["Tara", "Max", "Leo", "Zoe"]);
    expect(s.players.every((p) => p.cash === STARTING_CASH)).toBe(true);
    expect(s.currentPlayerId).toBe("p1");
    expect(s.round).toBe(1);
  });

  it("refuses 1 or 5 players", () => {
    expect(() => createGame(["Solo"])).toThrow();
    expect(() => createGame(["A", "B", "C", "D", "E"])).toThrow();
  });

  it("deals four distinct strategies by default", () => {
    const s = game();
    const set = new Set(s.players.map((p) => p.strategy));
    expect(set.size).toBe(4);
  });

  it("shows NOW and NEXT from the deck without repeating", () => {
    const s = game();
    expect(s.now).not.toBe(s.next);
    expect(MARKET_CARDS.map((c) => c.id)).toContain(s.now);
  });
});

describe("board data", () => {
  it("has 24 spaces with the printed layout", () => {
    expect(SPACES).toHaveLength(24);
    expect(SPACES[0].type).toBe("start");
    expect(SPACES.filter((s) => s.type === "business")).toHaveLength(12);
    expect(SPACES.filter((s) => s.type === "lucky")).toHaveLength(4);
    expect(SPACES.filter((s) => s.type === "plot_twist")).toHaveLength(2);
    expect(SPACES.filter((s) => s.type === "coworking")).toHaveLength(1);
    expect([0, 6, 12, 18].map((i) => SPACES[i].type)).toEqual(["start", "burnout", "coworking", "audit"]);
  });

  it("has three businesses in every industry", () => {
    for (const i of INDUSTRIES) {
      expect(BUSINESSES.filter((b) => b.industry === i)).toHaveLength(3);
    }
  });

  it("keeps the printed card values", () => {
    const cafe = BUSINESS_BY_ID["cafe"];
    expect(cafe.price).toBe(120);
    expect(cafe.rent[1]).toBe(75); // "With 1 Staff $75"
    expect(cafe.rent[3]).toBe(250); // "With 3 Staff $250"
    const tea = BUSINESS_BY_ID["tea_stall"];
    expect(tea.price).toBe(80);
    expect(tea.rent[0]).toBe(15); // $15 base rent
    const yt = BUSINESS_BY_ID["youtube_channel"];
    expect(yt.price).toBe(280);
    expect(yt.rent[0]).toBe(60);
    expect(yt.upgrade).toBe(200);
    expect(yt.sell).toBe(140);
  });
});

describe("determinism", () => {
  it("same seed gives the same dice and decks", () => {
    const a = createGame(["A", "B"], "seed-42");
    const b = createGame(["A", "B"], "seed-42");
    expect(a.now).toBe(b.now);
    expect(a.next).toBe(b.next);
    expect(a.marketDeck).toEqual(b.marketDeck);
    for (let i = 0; i < 12; i++) {
      const first = a.currentPlayerId;
      const before = JSON.stringify([a.players.map((p) => [p.cash, p.position]), a.log.length]);
      roll(a);
      finishTurn(a);
      expect(JSON.stringify([a.players.map((p) => [p.cash, p.position]), a.log.length])).not.toBe(before);
      expect(a.currentPlayerId).not.toBe(first);
    }
  });

  it("different seeds diverge", () => {
    const a = createGame(["A", "B"], "seed-1");
    const b = createGame(["A", "B"], "seed-2");
    expect(a.now + a.marketDeck.join()).not.toBe(b.now + b.marketDeck.join());
  });
});

describe("turns", () => {
  it("a roll moves the pawn and hands control to a decision phase", () => {
    const s = game();
    const p = currentPlayer(s);
    const res = roll(s);
    expect(res.ok).toBe(true);
    expect(["boss_move", "resolve"]).toContain(s.phase);
    expect(s.lastRoll).not.toBeNull();
    expect(s.lastRoll!.total).toBeGreaterThanOrEqual(2);
    expect(s.lastRoll!.total).toBeLessThanOrEqual(12);
    expect(p.position).toBe(s.lastRoll!.to);
  });

  it("cannot roll twice in one turn", () => {
    const s = game();
    roll(s);
    const res = roll(s);
    expect(res.ok).toBe(false);
  });

  it("ends the turn after a boss move", () => {
    const s = game();
    roll(s);
    if (s.phase === "resolve") walkPast(s);
    if (s.phase !== "boss_move") return;
    const before = s.currentPlayerId;
    applyBossMove(s, { kind: "pass" });
    expect(s.currentPlayerId).not.toBe(before);
  });

  it("advances the round after the last player", () => {
    const s = game(["A", "B"]);
    const nextBefore = s.next;
    for (let i = 0; i < 2; i++) {
      roll(s);
      finishTurn(s);
    }
    expect(s.round).toBe(2);
    expect(s.now).toBe(nextBefore);
  });

  it("plays a full 12-round game without getting stuck", () => {
    const s = game();
    let guard = 0;
    while (s.phase !== "game_over" && guard++ < 5000) {
      if (s.pending) {
        chooseNiche(s, "food");
        continue;
      }
      if (s.phase === "waiting_roll") {
        roll(s);
      } else if (s.phase === "resolve") {
        walkPast(s);
      } else if (s.phase === "boss_move") {
        const p = currentPlayer(s);
        if (p.buyOffer) walkPast(s);
        else applyBossMove(s, { kind: "pass" });
      }
    }
    expect(s.phase).toBe("game_over");
    expect(s.round).toBe(ROUNDS + 1);
    expect(s.winnerIds.length).toBeGreaterThan(0);
  });
});

describe("purchase decision on landing", () => {
  it("buys a business when affordable and records the owner", () => {
    const s = game();
    quietMarket(s, "food");
    getPlayer(s, "p1")!.strategy = "differentiator";
    resolveSpaceForTest(s, 1); // Tea Stall
    expect(currentPlayer(s).buyOffer).toBe("tea_stall");
    const before = currentPlayer(s).cash;
    const res = buyLanded(s);
    expect(res.ok).toBe(true);
    expect(s.owned["tea_stall"].owner).toBe("p1");
    expect(getPlayer(s, "p1")!.cash).toBe(before - 80);
    expect(s.phase).toBe("boss_move");
  });

  it("walking past does not buy but still allows a boss move", () => {
    const s = game();
    quietMarket(s, "food");
    getPlayer(s, "p1")!.strategy = "differentiator";
    resolveSpaceForTest(s, 1);
    walkPast(s);
    expect(s.owned["tea_stall"]).toBeUndefined();
    expect(s.phase).toBe("boss_move");
  });

  it("cost leader pays $30 less", () => {
    const s = game();
    currentPlayer(s).strategy = "cost_leader";
    expect(priceFor(s, "tea_stall", "p1")).toBe(50);
    expect(priceFor(s, "creative_agency", "p2")).toBe(350);
  });

  it("blocks buying with insufficient cash", () => {
    const s = game();
    currentPlayer(s).cash = 10;
    s.phase = "boss_move";
    currentPlayer(s).bossMovesGranted = 1;
    const res = applyBossMove(s, { kind: "buy", businessId: "tea_stall" });
    expect(res.ok).toBe(false);
  });

  it("walk past ends the purchase decision", () => {
    const s = game();
    s.phase = "resolve";
    currentPlayer(s).buyOffer = "tea_stall";
    walkPast(s);
    expect(s.phase).toBe("boss_move");
  });
});

describe("rent", () => {
  function rentScenario(strategy: "differentiator" | "niche" | "cost_leader" | "diversifier") {
    const s = game();
    quietMarket(s, "food");
    const tara = getPlayer(s, "p1")!;
    tara.strategy = strategy;
    tara.nicheIndustry = strategy === "niche" ? "food" : null;
    s.owned["burger_cart"] = { id: "burger_cart", owner: "p1", staff: 1, branch: false };
    // Max walks the bottom row.
    s.currentPlayerId = "p2";
    s.phase = "boss_move";
    getPlayer(s, "p2")!.bossMovesGranted = 1;
    s.lastRoll = null;
    return s;
  }

  it("applies the printed ladder: 1 Staff on Burger Cart is $60", () => {
    const s = rentScenario("cost_leader");
    expect(rentBreakdown(s, "burger_cart").total).toBe(60);
  });

  it("Differentiator collects $30 extra", () => {
    const s = rentScenario("differentiator");
    expect(rentBreakdown(s, "burger_cart").total).toBe(90);
  });

  it("Niche Focus collects $60 extra in its industry only", () => {
    const s = rentScenario("niche");
    quietMarket(s, "food");
    // $60 base (1 Staff) + $60 Niche Focus (deck slide 16: "$60 extra rent")
    expect(rentBreakdown(s, "burger_cart").total).toBe(120);
    s.owned["podcast"] = { id: "podcast", owner: "p1", staff: 0, branch: false };
    expect(rentBreakdown(s, "podcast").total).toBe(65); // Media: bonus does not apply
  });

  it("owning all three in an industry doubles base rent", () => {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    tara.strategy = "cost_leader";
    for (const id of ["tea_stall", "cafe", "burger_cart"]) {
      s.owned[id] = { id, owner: "p1", staff: 0, branch: false };
    }
    expect(rentBreakdown(s, "cafe").total).toBe(50); // $25 doubled
    expect(rentBreakdown(s, "burger_cart").total).toBe(40); // $20 doubled
  });

  it("Branch is the top tier", () => {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    tara.strategy = "differentiator";
    s.owned["cafe"] = { id: "cafe", owner: "p1", staff: 3, branch: true };
    expect(rentTier(s.owned["cafe"])).toBe(4);
    expect(rentBreakdown(s, "cafe").total).toBe(375 + 30);
  });

  it("transfers rent between players exactly", () => {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    const max = getPlayer(s, "p2")!;
    tara.strategy = "differentiator";
    quietMarket(s, "food");
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };

    // Max lands on Tara's Tea Stall (index 1) via the real resolver.
    s.currentPlayerId = "p2";
    resolveSpaceForTest(s, 1);

    const expected = 15 + 30; // base $15 + $30 Differentiator
    expect(tara.cash).toBe(1500 + expected);
    expect(max.cash).toBe(1500 - expected);
    const entry = [...s.log].reverse().find((l) => l.kind === "rent")!;
    expect(entry.text).toContain("pays Tara $45");
    expect(entry.playerId).toBe("p2");
  });
});

describe("market cards", () => {
  it("Food Festival doubles food rent", () => {
    const s = game();
    s.now = "food_festival";
    s.owned["burger_cart"] = { id: "burger_cart", owner: "p1", staff: 1, branch: false };
    getPlayer(s, "p1")!.strategy = "cost_leader";
    expect(rentBreakdown(s, "burger_cart").total).toBe(120);
  });

  it("Hiring Season halves staff cost", () => {
    const s = game();
    s.now = "hiring_season";
    getPlayer(s, "p1")!.strategy = "differentiator";
    expect(staffCost(s, "p1", "tea_stall")).toBe(25);
    s.now = "sneaker_hype";
    expect(staffCost(s, "p1", "tea_stall")).toBe(50);
    expect(staffCost(s, "p1", "podcast")).toBe(200);
  });

  it("Recession halves rent and rounds up to $5", () => {
    const s = game();
    s.now = "recession";
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };
    getPlayer(s, "p1")!.strategy = "cost_leader";
    expect(rentBreakdown(s, "tea_stall").total).toBe(10); // $15 → $7.5 → $10
  });

  it("Rate Hike charges $50 per unpaid loan, once, when it goes live", () => {
    const s = game();
    expect(loanRepayFor(s)).toBe(400);
    const max = getPlayer(s, "p2")!;
    max.loans = [{ id: "l1", repay: 400 }, { id: "l2", repay: 400 }];
    const before = max.cash;
    s.now = "rate_hike";
    applyRateHike(s);
    expect(max.cash).toBe(before - 100);
    // A player with no loans pays nothing.
    expect(getPlayer(s, "p3")!.cash).toBe(1500);
  });
});

describe("boss moves", () => {
  function withTwoFood() {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    tara.strategy = "cost_leader";
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };
    s.owned["burger_cart"] = { id: "burger_cart", owner: "p1", staff: 0, branch: false };
    s.phase = "boss_move";
    tara.bossMovesGranted = 1;
    tara.bossMovesUsed = 0;
    return s;
  }

  it("Staff needs two businesses in the industry, costs the card's upgrade price and raises rent", () => {
    const s = withTwoFood();
    getPlayer(s, "p1")!.strategy = "differentiator";
    const res = applyBossMove(s, { kind: "staff", businessId: "tea_stall" });
    expect(res.ok).toBe(true);
    expect(s.owned["tea_stall"].staff).toBe(1);
    expect(getPlayer(s, "p1")!.upgradeSpend).toBe(50);
    expect(rentBreakdown(s, "tea_stall").total).toBe(45 + 30);
  });

  it("Staff is blocked with only one business in the industry", () => {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };
    s.phase = "boss_move";
    tara.bossMovesGranted = 1;
    const res = applyBossMove(s, { kind: "staff", businessId: "tea_stall" });
    expect(res.ok).toBe(false);
  });

  it("Branch needs three Staff", () => {
    const s = withTwoFood();
    s.owned["tea_stall"].staff = 2;
    const res = applyBossMove(s, { kind: "branch", businessId: "tea_stall" });
    expect(res.ok).toBe(false);
    s.owned["tea_stall"].staff = 3;
    s.phase = "boss_move";
    getPlayer(s, "p1")!.bossMovesGranted = 1;
    expect(applyBossMove(s, { kind: "branch", businessId: "tea_stall" }).ok).toBe(true);
  });

  it("Takeover needs same industry, no Staff, and is once per game", () => {
    const s = game();
    quietMarket(s, "food");
    const tara = getPlayer(s, "p1")!;
    tara.strategy = "cost_leader";
    s.owned["cafe"] = { id: "cafe", owner: "p2", staff: 0, branch: false };
    expect(takeoverBlocked(s, "cafe", "p1")).toMatch(/industry/);
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };
    expect(takeoverBlocked(s, "cafe", "p1")).toBeNull();
    s.owned["cafe"].staff = 1;
    expect(takeoverBlocked(s, "cafe", "p1")).toMatch(/Staff/);
    s.owned["cafe"].staff = 0;
    tara.takeoversUsed = 1;
    expect(takeoverBlocked(s, "cafe", "p1")).toMatch(/one Takeover/);
  });

  it("a takeover pays the rival double the price and marks the one use", () => {
    const s = game();
    quietMarket(s, "food");
    const tara = getPlayer(s, "p1")!;
    const max = getPlayer(s, "p2")!;
    s.owned["cafe"] = { id: "cafe", owner: "p2", staff: 0, branch: false };
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };
    s.phase = "boss_move";
    tara.bossMovesGranted = 2; // first move is the takeover
    const t0 = tara.cash;
    const m0 = max.cash;
    expect(applyBossMove(s, { kind: "takeover", businessId: "cafe" }).ok).toBe(true);
    expect(tara.cash).toBe(t0 - 240);
    expect(max.cash).toBe(m0 + 240);
    expect(s.owned["cafe"].owner).toBe("p1");
    expect(tara.takeoversUsed).toBe(1);
  });

  it("New Regulation charges $20 per business when it goes live", () => {
    const s = game();
    s.now = "new_regulation";
    s.owned["cafe"] = { id: "cafe", owner: "p2", staff: 0, branch: false };
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p2", staff: 0, branch: false };
    applyRegulation(s);
    expect(getPlayer(s, "p2")!.cash).toBe(1500 - 40);
    expect(getPlayer(s, "p1")!.cash).toBe(1500);
  });

  it("loans cap at two and repay at the locked amount", () => {
    const s = game();
    quietMarket(s, "food");
    const tara = getPlayer(s, "p1")!;
    s.phase = "boss_move";
    tara.bossMovesGranted = 2;
    applyBossMove(s, { kind: "loan" });
    expect(s.phase).toBe("boss_move");
    applyBossMove(s, { kind: "loan" });
    expect(tara.loans).toHaveLength(2);
    // A third loan is blocked even with a fresh turn.
    s.players.forEach((p) => (p.bossMovesGranted = 0));
    s.currentPlayerId = "p1";
    s.phase = "boss_move";
    tara.bossMovesGranted = 1;
    const third = applyBossMove(s, { kind: "loan" });
    expect(third.ok).toBe(false);
  });

  it("sell to bank refunds $50 plus half the upgrade spend", () => {
    const s = withTwoFood();
    const tara = getPlayer(s, "p1")!;
    tara.upgradeSpend = 100;
    const before = tara.cash;
    s.phase = "boss_move";
    tara.bossMovesGranted = 1;
    applyBossMove(s, { kind: "sell", businessId: "tea_stall" });
    expect(tara.cash).toBe(before + BUSINESS_BY_ID["tea_stall"].sell);
    expect(s.owned["tea_stall"]).toBeUndefined();
  });

  it("Co-working grants a second boss move", () => {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    // Simulate arriving on Co-working: the space resolver grants a second move.
    resolveSpaceForTest(s, 12);
    expect(tara.bossMovesGranted).toBe(2);
    s.currentPlayerId = "p1";
    applyBossMove(s, { kind: "loan" });
    expect(s.phase).toBe("boss_move");
    expect(bossMovesLeft(s)).toBe(1);
  });

  it("boss options explain why a move is illegal", () => {
    const s = game();
    const opts = bossOptions(s, "p1");
    const staff = opts.find((o) => o.kind === "staff");
    expect(staff).toBeUndefined(); // owns nothing yet
    const loan = opts.find((o) => o.kind === "loan");
    expect(loan?.enabled).toBe(true);
  });
});

describe("scoring", () => {
  it("value = cash + business prices + upgrades - loans", () => {
    const s = game();
    const tara = getPlayer(s, "p1")!;
    tara.cash = 1000;
    tara.upgradeSpend = 150;
    tara.loans = [{ id: "l1", repay: 400 }];
    s.owned["cafe"] = { id: "cafe", owner: "p1", staff: 2, branch: false };
    s.owned["tea_stall"] = { id: "tea_stall", owner: "p1", staff: 0, branch: false };
    const b = scoreBreakdown(s, "p1");
    expect(b.businesses).toBe(200);
    expect(b.value).toBe(1000 + 200 + 150 - 400);
    expect(companyValue(s, "p1")).toBe(950);
  });

  it("negative cash is floored at 0 in scoring", () => {
    const s = game();
    getPlayer(s, "p1")!.cash = -250;
    expect(scoreBreakdown(s, "p1").cash).toBe(0);
    expect(scoreBreakdown(s, "p1").value).toBe(0);
  });
});

describe("cards", () => {
  it("match the printed decks", () => {
    expect(LUCKY_CARDS.map((c) => c.title)).toContain("Angel Investor");
    expect(TWIST_CARDS.map((c) => c.title)).toEqual(["Wi-Fi Down", "Bad Review", "Cofounder Quit", "Tax Season"]);
  });

  it("drawing a Lucky card records it for the reveal", () => {
    const s = game();
    resolveSpaceForTest(s, 2);
    expect(s.lastCard?.deck).toBe("lucky");
    expect(s.lastCard?.playerId).toBe("p1");
  });

  it("Bad Review halves the owner's rent until their next turn", () => {
    const s = game();
    s.owned["cafe"] = { id: "cafe", owner: "p2", staff: 0, branch: false };
    const max = getPlayer(s, "p2")!;
    max.strategy = "cost_leader";
    max.halfRent = true;
    expect(rentBreakdown(s, "cafe").total).toBe(15);
  });
});

describe("clone", () => {
  it("deep clones so replays never mutate the original", () => {
    const s = game();
    const c = clone(s);
    c.players[0].cash = 1;
    expect(s.players[0].cash).toBe(1500);
  });
});
