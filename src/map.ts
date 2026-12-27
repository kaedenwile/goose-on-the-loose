import { regions, waterways, guardians } from "./world.ts";
import type { frames } from "./park.ts";

const SPEED = 3;
type Terrain = "grass" | "stone" | "water" | "deep" | "night";

export interface Tile {
  terrain: Terrain;
  speed: number;
  barrier: boolean;
  surface?: string;
  current?: Point;
  prop?: keyof typeof frames;
  radii?: Point;
}

const GRASS: Tile = { terrain: "grass", speed: SPEED, barrier: false };
const VOID: Tile = { terrain: "night", speed: SPEED, barrier: true };
const WATER: Tile = { terrain: "water", speed: SPEED / 2, barrier: false };

type Direction = "Up" | "Right" | "Down" | "Left";

export class DoorTile implements Tile {
  terrain: Terrain = "grass";
  speed = SPEED;
  barrier = false;
  readonly prop: `gate${Direction}`;

  constructor(public doorId: string, direction: Direction) {
    this.prop = `gate${direction}`;
  }
}

function obstacle(prop: Tile["prop"], x: number, y: number): Tile {
  return { ...GRASS, barrier: true, prop, radii: { x, y } };
}

const charMap: Record<string, Tile> = {
  "*": GRASS,
  "$": GRASS,
  G: GRASS,
  W: WATER,
  E: { ...WATER, current: { x: 1.25, y: 0 } },
  V: { ...WATER, current: { x: -1.25, y: 0 } },
  D: { ...WATER, terrain: "deep" },
  "<": { ...WATER, current: { x: -5.5, y: 0 } },
  S: { ...VOID, terrain: "stone" },
  " ": VOID,
  T: obstacle("oak", 0.35, 0.32),
  A: obstacle("maple", 0.35, 0.32),
  B: obstacle("bench", 0.48, 0.30),
  L: obstacle("lantern", 0.22, 0.22),
  H: obstacle("bush", 0.42, 0.36),
  R: obstacle("berries", 0.42, 0.36),
  ">": obstacle("sign", 0.26, 0.24),
  f: { ...GRASS, prop: "daisies" },
  p: { ...GRASS, prop: "poppies" },
  v: { ...GRASS, prop: "lupine" },
  m: { ...GRASS, prop: "mushrooms" },
  r: { ...WATER, prop: "reeds" },
  o: { ...WATER, prop: "bloom" },
  l: { ...WATER, prop: "lily" },
};

export type Habitat = "land" | "water" | "both" | "shallows";
export function wet(tile: Tile) {
  return tile.terrain === "water" || tile.terrain === "deep";
}
export function allows(tile: Tile, habitat: Habitat) {
  if (habitat === "shallows") return tile.terrain !== "deep";
  return habitat === "both" || wet(tile) === (habitat === "water");
}

export type Point = { x: number, y: number };
export const creatures = {
  y: "brood", w: "fry", a: "pike", x: "fox", b: "boar", h: "adder", Z: "boss",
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
  // Top-left tile in field coordinates, including any leading blank cells.
  origin: Point = { x: 0, y: 0 };
  chest?: Point;
  chart?: Point;
  station: Point = { x: 0, y: 0 };
  enemies: { kind: Species, pos: Point }[] = [];
  gates: Record<string, Point & { direction: Direction }> = {};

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
    );

    const rows = map.trimEnd().split(/\r?\n/g);
    const gateDirection = (col: number, row: number): Direction => {
      // A room can bend around a neighbor, so check the local edge.
      const outside = (x: number, y: number) => !rows[y]?.[x] || rows[y][x] === " ";
      if (outside(col, row - 1)) return "Up";
      if (outside(col, row + 1)) return "Down";
      if (outside(col - 1, row)) return "Left";
      if (outside(col + 1, row)) return "Right";
      throw Error(`Interior gate in ${id} at ${col},${row}`);
    };

    const afloat = waterways.has(id);
    this.tiles = rows.map(((row, rowIdx) => row.split("").map(((tile, colIdx) => {
      // The mill's tailrace is behind a safety grating, even with Dive.
      if (id === "MILL" && tile === "D") return { ...charMap.D, barrier: true };

      if (tile === "Y") {
        if (!guardians[id]) throw Error("Unknown tributary guardian in " + id);
        const kind = guardians[id].kind;
        this.enemies.push({ kind, pos: { x: colIdx + 0.5, y: rowIdx + 0.5 } });
        return GRASS;
      }
      if (tile === "?") {
        this.chart = { x: colIdx + 0.5, y: rowIdx + 0.5 };
        return afloat ? WATER : GRASS;
      }
      if (tile === "C") {
        this.chest = { x: colIdx + 0.5, y: rowIdx + 0.5 };
        return { ...(afloat ? WATER : GRASS), barrier: true, radii: { x: 0.42, y: 0.34 } };
      }
      if (tile === "&") {
        this.station = { x: colIdx + 0.5, y: rowIdx + 0.5 };
        return obstacle(undefined, 0.46, 0.42);
      }
      if (/\d/.test(tile)) {
        const direction = gateDirection(colIdx, rowIdx);
        this.gates[tile] = { x: colIdx + 0.5, y: rowIdx + 0.5, direction };
        const door = new DoorTile(tile, direction);
        if (afloat) door.terrain = "water";
        return door;
      } else if (tile === "*") {
        this.start = { x: colIdx, y: rowIdx };
      } else if (tile === "$") {
        this.dudeSpawns.push({x: colIdx, y: rowIdx});
      }

      if (spawns[tile]) {
        this.enemies.push({ kind: spawns[tile], pos: { x: colIdx + 0.5, y: rowIdx + 0.5 } });
        return afloat || tile === "a" ? WATER : GRASS;
      }
      if (surfaces[tile]) return surfaces[tile];
      if (!charMap[tile]) {
        throw Error(`Unknown tile: ${tile}`);
      }

      return charMap[tile];
    }))));
  }

  tileAt(pos: { x: number, y: number }): Tile {
    return this.tiles[Math.floor(pos.y)]?.[Math.floor(pos.x)] ?? VOID;
  }

  blocksPoint(pos: Point): boolean {
    const { barrier, radii } = this.tileAt(pos);
    if (!radii) return barrier;
    const dx = pos.x - Math.floor(pos.x) - 0.5;
    const dy = pos.y - Math.floor(pos.y) - 0.5;
    return Math.hypot(dx / radii.x, dy / radii.y) < 1;
  }
}

// Each exit and its reciprocal gate are one tile apart. The destination
// in the level file is the open landing one more tile inside that room.
export function placeRooms(maps: Record<string, GameMap>) {
  const first = Object.values(maps)[0];
  const placed = new Set([first]);
  const steps = {
    Up: { x: 0, y: -1 }, Right: { x: 1, y: 0 },
    Down: { x: 0, y: 1 }, Left: { x: -1, y: 0 },
  };
  for (const map of placed) {
    for (const [id, gate] of Object.entries(map.gates)) {
      const path = map.doorPaths[id];
      const other = maps[path.mapId];
      const { x, y } = steps[gate.direction];
      const landing = { x: path.at.x + 0.5, y: path.at.y + 0.5 };
      const back = other.tileAt({ x: landing.x - x, y: landing.y - y });
      if (!(back instanceof DoorTile) || other.doorPaths[back.doorId].mapId !== map.id ||
          other.tileAt(landing).barrier || other.tileAt(landing) instanceof DoorTile) {
        throw Error(`Invalid crossing from ${map.id} gate ${id} to ${path.mapId}`);
      }
      const left = map.origin.x + gate.x + 2*x - landing.x;
      const top = map.origin.y + gate.y + 2*y - landing.y;
      if (placed.has(other) && (other.origin.x !== left || other.origin.y !== top)) {
        throw Error(`Misaligned crossing from ${map.id} to ${other.id}`);
      }
      other.origin = { x: left, y: top };
      placed.add(other);
    }
  }
  if (placed.size !== Object.keys(maps).length) throw Error("Disconnected field map");

  const occupied = new Set<string>();
  for (const room of placed) {
    room.tiles.forEach((row, y) => row.forEach((tile, x) => {
      if (tile === VOID) return;
      const key = (room.origin.x+x) + "," + (room.origin.y+y);
      if (occupied.has(key)) throw Error(`Room overlap at ${room.id} tile ${x},${y}`);
      occupied.add(key);
    }));
  }
}
