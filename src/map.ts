import { regions } from "./world.ts";
import type { frames } from "./park.ts";

const SPEED = 3;
type Terrain = "grass" | "stone" | "water" | "deep" | "night";

export interface Tile {
  terrain: Terrain;
  speed: number;
  barrier: boolean;
  surface?: string;
  prop?: keyof typeof frames;
}

const GRASS: Tile = { terrain: "grass", speed: SPEED, barrier: false };
const VOID: Tile = { terrain: "night", speed: SPEED, barrier: true };
const WATER: Tile = { terrain: "water", speed: SPEED / 2, barrier: false };

export class DoorTile implements Tile {
  terrain = "grass" as const;
  speed = SPEED;
  barrier = false;
  prop = "gate" as const;

  constructor(public doorId: string) {}
}

const charMap: Record<string, Tile> = {
  "*": GRASS,
  "$": GRASS,
  G: GRASS,
  W: WATER,
  D: { ...WATER, terrain: "deep", barrier: true },
  S: { ...VOID, terrain: "stone" },
  " ": VOID,
  "`": { ...VOID, barrier: false, speed: SPEED * 2 },
  T: { ...GRASS, barrier: true, prop: "oak" },
  A: { ...GRASS, barrier: true, prop: "maple" },
  B: { ...GRASS, barrier: true, prop: "bench" },
  L: { ...GRASS, barrier: true, prop: "lantern" },
  H: { ...GRASS, barrier: true, prop: "bush" },
  R: { ...GRASS, barrier: true, prop: "berries" },
  ">": { ...GRASS, barrier: true, prop: "sign" },
  f: { ...GRASS, prop: "daisies" },
  p: { ...GRASS, prop: "poppies" },
  v: { ...GRASS, prop: "lupine" },
  m: { ...GRASS, prop: "mushrooms" },
  r: { ...WATER, prop: "reeds" },
  o: { ...WATER, prop: "bloom" },
  l: { ...WATER, prop: "lily" },
};

export type Point = { x: number, y: number };
export const creatures = {
  x: "fox", b: "boar", h: "adder", Z: "boss",
  q: "wolf", j: "mink", c: "crab", u: "tortoise", i: "heron", k: "hawk", n: "moth", z: "newt",
} as const;
export type Species = typeof creatures[keyof typeof creatures];
const spawns: Record<string, Species> = creatures;

const surfaces: Record<string, Tile> = {
  "~": { ...GRASS, surface: "ice" },
  ":": { ...GRASS, surface: "peat", speed: 1.9 },
  "!": { ...GRASS, surface: "cinder" },
  ".": { ...GRASS, surface: "paving", speed: 3.7 },
  ";": { ...GRASS, surface: "litter", speed: 3.5 },
  ",": { ...GRASS, surface: "shingle", speed: 3.65 },
};

export class GameMap {
  station: Point = { x: 0, y: 0 };
  enemies: { kind: Species, pos: Point }[] = [];
  gates: Record<string, Point> = {};

  start: { x: number, y: number };
  tiles: Tile[][];
  doorPaths: { [doorId: string]: {
    mapId: string,
    at: { x: number, y: number }
  }};
  dudeSpawns: {x: number, y: number}[] = [];

  readonly region: string;

  constructor(file: string, readonly id = "") {
    this.region = regions[id] ?? "pond";
    this.start = { x: 1, y: 1 };

    const [map, paths] = file.split("===");

    this.tiles = map.split(/\r?\n/g).map(((row, rowIdx) => row.split("").map(((tile, colIdx) => {
      if (tile === "&") {
        this.station = { x: colIdx + 0.5, y: rowIdx + 0.5 };
        return { ...GRASS, barrier: true };
      }
      if (/\d/.test(tile)) {
        this.gates[tile] = { x: colIdx + 0.5, y: rowIdx + 0.5 };
        return new DoorTile(tile);
      } else if (tile === "*") {
        this.start = { x: colIdx, y: rowIdx };
      } else if (tile === "$") {
        this.dudeSpawns.push({x: colIdx, y: rowIdx});
      }

      if (spawns[tile]) {
        this.enemies.push({ kind: spawns[tile], pos: { x: colIdx + 0.5, y: rowIdx + 0.5 } });
        return GRASS;
      }
      if (surfaces[tile]) return surfaces[tile];
      if (!charMap[tile]) {
        throw Error(`Unknown tile: ${tile}`);
      }

      return charMap[tile];
    }))));

    this.doorPaths = Object.fromEntries(
      paths.split(/\r?\n/g)
        .map(line => line.replace(/\s/g, ""))
        .filter(a => a) // remove blank lines
        .map(line => {
          const [doorId, mapId, x, y] = line.split(/[-,@]/g);
         return [
           doorId,
           { mapId, at: {x: parseInt(x),y: parseInt(y)}}
         ]
        })
    )
  }

  tileAt(pos: { x: number, y: number }): Tile {
    return this.tiles[Math.floor(pos.y)]?.[Math.floor(pos.x)] ?? VOID;
  }

}
