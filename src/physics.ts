import type { GameMap } from "./map.ts";

type XY = { x: number; y: number };

// Sweep the leading edge across every tile boundary, even after a long frame.
// At a corner the ellipse gets narrower with distance from its center.
function slide(map: GameMap, axis: "x" | "y", start: number, across: number,
               delta: number, ellipse?: XY): number {
  if (!delta) return start;
  const other = axis === "x" ? "y" : "x";
  const radius = ellipse?.[axis] ?? 0.5;
  const halfWidth = ellipse?.[other] ?? 0.5;
  const sign = Math.sign(delta);
  let end = start + delta;
  for (let i = Math.floor(across - halfWidth); i < Math.ceil(across + halfWidth); i++) {
    const gap = Math.max(0, i - across, across - i - 1);
    if (gap >= halfWidth - 1e-9) continue;
    const reach = ellipse ? radius * Math.sqrt(1 - (gap / halfWidth) ** 2) : radius;
    const first = Math.floor(start + sign * reach);
    const last = Math.floor(end + sign * reach);
    for (let j = first; sign * (last - j) >= 0; j += sign) {
      const pos = axis === "x" ? { x: j, y: i } : { x: i, y: j };
      if (!map.tileAt(pos).barrier) continue;
      const limit = sign > 0 ? j - reach : j + 1 + reach;
      end = sign > 0 ? Math.min(end, limit) : Math.max(end, limit);
      break;
    }
  }
  return end;
}

export function doPhysics(map: GameMap, dt: number, pos: XY, move: XY, ellipse?: XY): XY {
  const distance = map.tileAt(pos).speed * dt;
  // Keep diagonal movement close to its intended path on slower frames.
  const steps = Math.max(1, Math.ceil(distance * Math.max(Math.abs(move.x), Math.abs(move.y)) / 0.15));
  let { x, y } = pos;
  for (let step = 0; step < steps; step++) {
    x = slide(map, "x", x, y, distance * move.x / steps, ellipse);
    y = slide(map, "y", y, x, distance * move.y / steps, ellipse);
  }
  return { x, y };
}
