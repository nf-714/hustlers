/**
 * Deterministic, serialisable PRNG (mulberry32).
 * The whole generator state is a single uint32, so a game can be saved,
 * replayed and resumed from any point using only { seed, rngState }.
 */

export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  const s = seed.trim() || "hustle";
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0 || 1;
}

export function nextUint(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) >>> 0;
  const out = (() => {
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  })();
  return [out, t >>> 0];
}

/** Returns a number in [0, n) plus the advanced state. */
export function nextInt(state: number, n: number): [number, number] {
  const [v, s] = nextUint(state);
  return [Math.floor(v * n), s];
}

/** Fisher–Yates shuffle, returns [array, newState]. Never mutates the input. */
export function shuffle<T>(arr: readonly T[], state: number): [T[], number] {
  const out: T[] = Array.from(arr);
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    const [j, ns] = nextInt(s, i + 1);
    s = ns;
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return [out, s];
}

export function rollDie(state: number): [number, number] {
  const [v, s] = nextInt(state, 6);
  return [v + 1, s];
}

/**
 * Calibrated board dice for the reference game.
 * Index i is consumed once per turn (rounds 1..12, players in seat order).
 * Using integers keeps the reference replay byte-identical forever.
 * Values are overwritten by tests/reference calibration; see RULES.md.
 */
export const REFERENCE_SEED = "hustle-tara";
export const CALIBRATED_ROLLS: readonly number[] = [];
