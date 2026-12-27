import { allows, type Habitat, type GameMap } from "./map.ts";

type XY = { x: number; y: number };

// Sweep the leading edge across every tile boundary, even after a long frame.
// At a corner the ellipse gets narrower with distance from its center.
function slide(map: GameMap, axis: "x" | "y", start: number, across: number,
               delta: number, habitat: Habitat, ellipse?: XY): number {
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
      const tile = map.tileAt(pos);
      if (allows(tile, habitat) && (!tile.barrier || tile.radii)) continue;
      const limit = sign > 0 ? j - reach : j + 1 + reach;
      end = sign > 0 ? Math.min(end, limit) : Math.max(end, limit);
      break;
    }
  }
  return end;
}

// Expand each prop by the moving body's footprint. Projecting back to the
// oval lets an off-center approach carry the actor around its curved edge.
function propContact(map: GameMap, x: number, y: number, body: XY): XY | undefined {
  for (let row = Math.floor(y - body.y); row <= Math.floor(y + body.y); row++) {
    for (let col = Math.floor(x - body.x); col <= Math.floor(x + body.x); col++) {
      const radii = map.tiles[row]?.[col]?.radii;
      if (!radii) continue;
      const dx = x - col - 0.5;
      const dy = y - row - 0.5;
      const d = Math.hypot(dx / (radii.x + body.x), dy / (radii.y + body.y));
      if (d >= 1 - 1e-9) continue;
      if (!d) return { x: 0, y: 0 };
      return { x: dx * (1 / d - 1), y: dy * (1 / d - 1) };
    }
  }
}

export function doPhysics(map: GameMap, dt: number, pos: XY, move: XY, ellipse?: XY, habitat: Habitat = "both"): XY {
  const distance = map.tileAt(pos).speed * dt;
  // Keep diagonal movement close to its intended path on slower frames.
  const steps = Math.max(1, Math.ceil(distance * Math.max(Math.abs(move.x), Math.abs(move.y)) / 0.15));
  const body = ellipse ?? { x: 0.5, y: 0.5 };
  let { x, y } = pos;
  for (let step = 0; step < steps; step++) {
    let nextX = slide(map, "x", x, y, distance * move.x / steps, habitat, ellipse);
    let nextY = slide(map, "y", y, nextX, distance * move.y / steps, habitat, ellipse);
    // A second prop or a wall can limit the slide. Keep the last safe
    // position if the actor is wedged between obstacles.
    let push = propContact(map, nextX, nextY, body);
    for (let pass = 0; push && pass < 3; pass++) {
      nextX = slide(map, "x", nextX, nextY, push.x, habitat, ellipse);
      nextY = slide(map, "y", nextY, nextX, push.y, habitat, ellipse);
      push = propContact(map, nextX, nextY, body);
    }
    if (push) break;
    x = nextX;
    y = nextY;
  }
  return { x, y };
}
