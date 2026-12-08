import type { Industry, MarketId, StrategyId } from "./data";

export type PlayerId = string;

export type Phase = "waiting_roll" | "resolve" | "boss_move" | "game_over";

export interface OwnedBusiness {
  id: string;
  owner: PlayerId;
  staff: number; // 0..3
  branch: boolean;
}

export interface Loan {
  id: string;
  repay: number;
}

export interface Player {
  id: PlayerId;
  name: string;
  color: string; // colour id from PLAYER_COLORS
  isBot: boolean;
  strategy: StrategyId;
  nicheIndustry: Industry | null;
  cash: number;
  position: number;
  loans: Loan[];
  /** Paid into Staff, Branches and takeovers. Counts in the final score. */
  upgradeSpend: number;
  takeoversUsed: number;
  skipTurns: number;
  /** Business just landed on and awaiting a buy / walk-past decision. */
  buyOffer: string | null;
  /** Boss moves granted this turn (1 normally, 2 after Co-working). */
  bossMovesGranted: number;
  bossMovesUsed: number;
  /** Bad Review: collects only half rent until their next turn starts. */
  halfRent: boolean;
}

export type LogKind =
  | "info"
  | "roll"
  | "buy"
  | "rent"
  | "fee"
  | "card"
  | "boss"
  | "market"
  | "skip"
  | "end";

export interface LogEntry {
  id: number;
  round: number;
  playerId: PlayerId | null;
  kind: LogKind;
  text: string;
  amount?: number;
}

export interface PendingChoice {
  kind: "niche";
  playerId: PlayerId;
}

export interface LastRoll {
  a: number;
  b: number;
  total: number;
  from: number;
  to: number;
  passedStart: boolean;
}

export interface DrawnCard {
  deck: "lucky" | "twist";
  cardId: string;
  title: string;
  text: string;
  playerId: PlayerId;
  /** Net cash change for the drawing player. */
  delta: number;
  /** What actually happened, in one line. */
  outcome: string;
}

export interface GameState {
  seed: string;
  rngState: number;
  phase: Phase;
  round: number;
  currentPlayerId: PlayerId;
  players: Player[];
  owned: Record<string, OwnedBusiness>;
  now: MarketId;
  next: MarketId;
  marketDeck: MarketId[];
  luckyDeck: number[];
  twistDeck: number[];
  lastRoll: LastRoll | null;
  /** The Lucky / Plot Twist card drawn this turn, if any. */
  lastCard: DrawnCard | null;
  log: LogEntry[];
  logCounter: number;
  pending: PendingChoice | null;
  winnerIds: PlayerId[];
}
