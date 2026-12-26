import type { frames } from "./park.ts";

const SPEED = 3;
type Terrain = "grass" | "stone" | "water" | "deep" | "night";

export interface Tile {
  terrain: Terrain;
  speed: number;
  barrier: boolean;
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

export class GameMap {

  start: { x: number, y: number };
  tiles: Tile[][];
  doorPaths: { [doorId: string]: {
    mapId: string,
    at: { x: number, y: number }
  }};
  dudeSpawns: {x: number, y: number}[] = [];

  constructor(file: string) {
    this.start = { x: 1, y: 1 };

    const [map, paths] = file.split("===");

    this.tiles = map.split(/\r?\n/g).map(((row, rowIdx) => row.split("").map(((tile, colIdx) => {
      if (/\d/.test(tile)) {
        return new DoorTile(tile);
      } else if (tile === "*") {
        this.start = { x: colIdx, y: rowIdx };
      } else if (tile === "$") {
        this.dudeSpawns.push({x: colIdx, y: rowIdx});
      }

      if (!charMap[tile]) {
        throw Error(`Unknown tile: ${tile}`);
      }

      return charMap[tile];
    }))));

    this.doorPaths = Object.fromEntries(
      paths.split(/r?\n/g)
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
