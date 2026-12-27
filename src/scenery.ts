import { frames } from "./park.ts";
import { UNIT } from "./const.ts";
import type { GameMap, Tile } from "./map.ts";

type Frame = keyof typeof frames;

function regional(map: GameMap, key: string): Frame {
  const frame = map.region + key;
  return (frame in frames ? frame : key) as Frame;
}
type Point = { x: number, y: number };
export type Layer = { y: number, draw: () => void };

export const atlas = new Image();
atlas.src = "/tilemaps/park.png";
export const atlasReady = atlas.decode();

const scale = UNIT / 16;
const flowers: Frame[] = ["daisies", "poppies", "lupine", "tuft", "pebbles", "tuft"];
const tall = new Set<Frame>(["oak", "maple", "lantern", "bench", "sign", "bush", "berries"]);

// Stable tile variation, including when revisiting a level.
function variation(x: number, y: number) {
  let hash = Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return (hash ^ (hash >>> 16)) >>> 0;
}

type Terrain = Tile["terrain"];
type Edge = "bank" | "drop" | "quay" | "footing" | "grove";

// Each boundary paints onto just one surface. Draw depth changes first
// so the shoreline can cover them at three-way junctions.
const edges: Record<Terrain, [Terrain, Edge][]> = {
  deep: [["water", "drop"], ["grass", "bank"], ["stone", "quay"], ["night", "grove"]],
  water: [["grass", "bank"], ["stone", "quay"], ["night", "grove"]],
  grass: [["stone", "footing"], ["night", "grove"]],
  stone: [["night", "grove"]],
  night: [],
};

function drawEdges(ctx: CanvasRenderingContext2D, map: GameMap, col: number, row: number, terrain: Terrain, seed: number) {
  const neighbors = map.tiles;
  for (const [target, edge] of edges[terrain]) {
    for (const dx of [-1, 1]) {
      for (const dy of [-1, 1]) {
        const vertical = neighbors[row + dy]?.[col]?.terrain ?? "night";
        const horizontal = neighbors[row]?.[col + dx]?.terrain ?? "night";
        const top = vertical === target;
        const left = horizontal === target;
        const diagonal = (neighbors[row + dy]?.[col + dx]?.terrain ?? "night") === target;
        if (!top && !left && (!diagonal || vertical !== terrain || horizontal !== terrain)) continue;
        const shape = top && left ? "inside" : top ? "top" : left ? "left" : "outside";
        ctx.save();
        ctx.translate(dx > 0 ? UNIT : 0, dy > 0 ? UNIT : 0);
        ctx.scale(-dx, -dy);
        const [u, v, w, h] = frames[regional(map, `${edge}${shape}`)];
        // Variable straight edges share depths at the center and corners.
        const quadrant = (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0);
        const variant = w > 8 ? (seed >> quadrant) & 1 : 0;
        ctx.drawImage(atlas, u + variant * 8, v, 8, h, 0, 0, UNIT / 2, UNIT / 2);
        ctx.restore();
      }
    }
  }
}

export function drawGround(ctx: CanvasRenderingContext2D, map: GameMap, offset: Point, time: number, player: Point) {
  const layers: Layer[] = [];
  function paint(name: Frame, x: number, y: number) {
    const [u, v, w, h] = frames[name];
    ctx.drawImage(atlas, u, v, w, h, x + (UNIT - w * scale) / 2, y + UNIT - h * scale, w * scale, h * scale);
  }
  function shadow(x: number, y: number, width: number) {
    ctx.globalAlpha = 0.24;
    ctx.drawImage(atlas, ...frames.shadow, x + (UNIT - width) / 2, y + UNIT * 0.72, width, UNIT / 2);
    ctx.globalAlpha = 1;
  }

  const firstX = Math.floor(-offset.x / UNIT) - 1;
  const firstY = Math.floor(-offset.y / UNIT);
  const lastX = Math.ceil((ctx.canvas.width - offset.x) / UNIT) + 1;
  const lastY = Math.ceil((ctx.canvas.height - offset.y) / UNIT) + 3;
  for (let row = firstY; row < lastY; row++) {
    for (let col = firstX; col < lastX; col++) {
      const x = offset.x + col * UNIT, y = offset.y + row * UNIT;
      const tile = map.tiles[row]?.[col];
      const terrain = tile?.terrain ?? "night";
      const seed = variation(col, row);
      if (terrain === "night") {
        const [u, v] = frames[regional(map, "forest")];
        ctx.drawImage(atlas, u + (col & 3) * 16, v + (row & 3) * 16, 16, 16, x, y, UNIT, UNIT);
        continue;
      }
      if (map.region === "pond") {
        paint(`${terrain}${seed % (terrain === "grass" ? 12 : 4)}` as Frame, x, y);
      } else {
        const base = terrain === "grass" ? "land" : terrain;
        paint(regional(map, base + (seed % (base === "land" ? 6 : 4))), x, y);
      }
      if (terrain === "water" || terrain === "deep") {
        if (seed % 7 === 0) paint(`spark${(Math.floor(time / 260) + seed) % 4}` as Frame, x, y);
      }
      ctx.save();
      ctx.translate(x, y);
      drawEdges(ctx, map, col, row, terrain, seed);
      ctx.restore();
      if (tile.surface) {
        paint(regional(map, "patch"), x, y);
        if (tile.surface === "cinder" && (Math.floor(time / 240) + seed) % 5 === 0) {
          ctx.fillStyle = "#ffeb98";
          ctx.fillRect(x + 30, y + 26, 6, 6);
        }
      } else if (!tile.prop && terrain === "grass" && seed % 5 === 0) {
        paint(map.region === "pond" ? flowers[Math.floor(seed / 5) % flowers.length] : regional(map, "detail"), x, y);
      }
      const prop = tile.prop;
      if (!prop) continue;
      if (tall.has(prop)) {
        shadow(x, y, frames[prop][2] * scale * 0.85);
        layers.push({ y: row + 0.5, draw() {
          if (row > player.y && row - player.y < 3.5 && Math.abs(col + 0.5 - player.x) < 1.8
              && (prop === "oak" || prop === "maple")) ctx.globalAlpha = 0.48;
          const tree = prop === "oak" || prop === "maple";
          paint(regional(map, tree && map.region !== "pond" ? "tree" : prop), x, y);
          ctx.globalAlpha = 1;
        }});
      } else {
        paint(regional(map, prop), x, y);
      }
    }
  }
  // Anchor particles to the world instead of the camera. Only the north
  // has steady snowfall; the other regions have smaller local accents.
  if (map.region !== "pond" && map.region !== "keep") {
    const snow = map.region === "snow";
    const ember = map.region === "ash";
    const count = snow ? 64 : 22;
    const size = 32 * UNIT;
    ctx.save();
    for (let i = 0; i < count * 3; i++) {
      const seed = variation(i, 97);
      const drift = Math.round(Math.sin(i + time / 1200) * (snow ? 32 : 12));
      const sx = (seed % size) + drift;
      const sy = (Math.floor(seed / size) + Math.floor(time / (ember ? -23 : 42))) & (size-1);
      const x = offset.x + sx, y = offset.y + sy;
      if (x < 0 || x > ctx.canvas.width || y < 0 || y > ctx.canvas.height) continue;
      ctx.globalAlpha = 0.4 + 0.28 * Math.sin(i + time / 260);
      ctx.fillStyle = snow ? "#ffffff" : ember ? "#ff9d4d" : map.region === "vale" ? "#ffee71" : "#e2ffb6";
      ctx.fillRect(x, y, snow ? 4 : 3, snow ? 4 : 6);
    }
    ctx.restore();
  }
  return { layers, shadow };
}
