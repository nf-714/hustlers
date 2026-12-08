/**
 * Board geometry in the 788 × 788 coordinate space of the printed board
 * image (public/board.png), measured from the Paper design.
 *
 * Ring: 22 → 766. Corners are 132 square, edge spaces 96 deep-pitch.
 * Clockwise from START (bottom-right).
 */
export const BOARD_PX = 788;

export type Edge = "bottom" | "left" | "top" | "right" | "corner";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  edge: Edge;
}

export function cellRect(i: number): Rect {
  if (i === 0) return { x: 634, y: 634, w: 132, h: 132, edge: "corner" };
  if (i < 6) return { x: 634 - 96 * i, y: 634, w: 96, h: 132, edge: "bottom" };
  if (i === 6) return { x: 22, y: 634, w: 132, h: 132, edge: "corner" };
  if (i < 12) return { x: 22, y: 634 - 96 * (i - 6), w: 132, h: 96, edge: "left" };
  if (i === 12) return { x: 22, y: 22, w: 132, h: 132, edge: "corner" };
  if (i < 18) return { x: 154 + 96 * (i - 13), y: 22, w: 96, h: 132, edge: "top" };
  if (i === 18) return { x: 634, y: 22, w: 132, h: 132, edge: "corner" };
  return { x: 634, y: 154 + 96 * (i - 19), w: 132, h: 96, edge: "right" };
}

export function cellCenter(i: number) {
  const r = cellRect(i);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** Ownership frame drawn just inside a space. */
export function ownedRect(i: number) {
  const r = cellRect(i);
  if (r.edge === "bottom" || r.edge === "top") return { x: r.x + 1, y: r.y, w: r.w - 2, h: r.h };
  return { x: r.x, y: r.y + 1, w: r.w, h: r.h - 2 };
}

/** Where pawns sit when several share a space. */
export function pawnOffset(slot: number, count: number) {
  if (count <= 1) return { dx: 0, dy: 0 };
  if (count === 2) return { dx: slot === 0 ? -20 : 20, dy: 0 };
  const grid = [
    { dx: -20, dy: -18 },
    { dx: 20, dy: -18 },
    { dx: -20, dy: 18 },
    { dx: 20, dy: 18 },
  ];
  if (count === 3 && slot === 2) return { dx: 0, dy: 18 };
  return grid[slot];
}

/** Anchor for Staff / Branch badges: on the outer, printed-price edge of the space. */
export function badgeAnchor(i: number) {
  const r = cellRect(i);
  switch (r.edge) {
    case "bottom":
      return { x: r.x + r.w / 2, y: r.y + r.h - 18, dir: "row" as const };
    case "top":
      return { x: r.x + r.w / 2, y: r.y + 18, dir: "row" as const };
    case "left":
      return { x: r.x + 18, y: r.y + r.h / 2, dir: "col" as const };
    case "right":
      return { x: r.x + r.w - 18, y: r.y + r.h / 2, dir: "col" as const };
    default:
      return { x: r.x + r.w / 2, y: r.y + r.h - 18, dir: "row" as const };
  }
}

/** Round track squares printed in the board centre. */
export function roundMarker(round: number) {
  return { x: 194.5 + 33.68 * (round - 1), y: 566, size: 27 };
}

export const NOW_SLOT = { x: 211, y: 295, w: 167, h: 234 };
export const NEXT_SLOT = { x: 409, y: 295, w: 167, h: 234 };

/** Spaces walked from `from`, `steps` forward, inclusive of the end. */
export function walkPath(from: number, steps: number, size = 24) {
  return Array.from({ length: steps }, (_, k) => (from + k + 1) % size);
}
