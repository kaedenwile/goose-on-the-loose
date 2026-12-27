import type { Species } from "./map.ts";
export const locations: Record<string, string> = {
  FACE: "West Face", PASS: "Long Pass", TOR: "Split Tor", PEAK: "The Summit",
  FALLS: "The Falls", RUINS: "Old Ramparts", BASIN: "The Basin", SPUR: "East Spur",
  GROVE: "Oak Hollow", BEND: "River Bend", BANK: "Low Banks", QUARRY: "The Quarry",
  MAP2: "West Court", FORD: "Stone Ford", ISLES: "The Isles", DIKE: "The Dike",
  MAP1_2: "Narrows", MAP1_1: "Goose Pond", MAP1_3: "South Shore", DELTA: "The Delta",
  FERRY: "Frost Ferry", PRESS: "Stamp Works", WEIR: "Floodgates", KILN: "Fire Kiln",
  VAULT: "Mill Vault", MILL: "Old Mill", CHANNEL: "The Riptide",
  SPRING: "The Upwelling",
  REEDS: "Whistle Reeds",
  LAGOON: "Moon Lagoon",
  CHUTE: "Needle Race",
  SHELF: "Coral Shelf",
  BELLS: "Sunken Bells",
  FAN: "Fan Reef",
  GROTTO: "Glass Grotto",
  SOUND: "Blue Sound",
  BREAKERS: "The Breakers",
  CROWN: "Crown Pool",
  GARDEN: "Coral Garden",
  DRAIN: "Whirlpool",
  ABYSS: "Blackwater",
  TRENCH: "Star Trench",
};

export const regions: Record<string, string> = {
  FERRY: "snow", PRESS: "keep", WEIR: "fen", KILN: "ash", VAULT: "keep",
  MILL: "keep",
  FACE: "snow",
  PASS: "snow",
  TOR: "snow",
  PEAK: "ash",
  FALLS: "snow",
  RUINS: "keep",
  BASIN: "keep",
  SPUR: "ash",
  GROVE: "vale",
  BEND: "vale",
  BANK: "fen",
  QUARRY: "keep",
  MAP2: "vale",
  FORD: "fen",
  ISLES: "fen",
  DIKE: "coast",
  MAP1_2: "pond",
  MAP1_1: "pond",
  MAP1_3: "pond",
  DELTA: "coast", CHANNEL: "coast",
  SPRING: "coast",
  REEDS: "fen",
  LAGOON: "coast",
  CHUTE: "snow",
  SHELF: "coast",
  BELLS: "keep",
  FAN: "coast",
  GROTTO: "snow",
  SOUND: "vale",
  BREAKERS: "coast",
  CROWN: "snow",
  GARDEN: "fen",
  DRAIN: "keep",
  ABYSS: "ash",
  TRENCH: "snow",
};

export const spillways: Record<string, string> = {
  DIKE: "Tide lock",
  BEND: "West channel",
  BASIN: "Reservoir",
  TOR: "Snowmelt",
};

// A recovered chart records just one world point, never a room footprint.
export const charts: Record<string, string> = {
  GROTTO: "TOR",
  MAP1_3: "DIKE",
  ISLES: "BEND",
  GROVE: "BASIN",
  QUARRY: "TOR",
};

export const waterways = new Set(["SPRING", "REEDS", "LAGOON", "CHUTE", "SHELF", "BELLS", "FAN", "GROTTO", "SOUND", "BREAKERS", "CROWN", "GARDEN", "DRAIN", "ABYSS", "TRENCH"]);
export const guardians: Record<string, { kind: Species; name: string }> = {
  DIKE: { kind: "crab", name: "Breakwater Claw" },
  BEND: { kind: "heron", name: "The Longbill" },
  BASIN: { kind: "newt", name: "The Mire King" },
  TOR: { kind: "wolf", name: "Frostfang" },
};

export const moveIndex = { skim: 0, dash: 1, edge: 2, volley: 3, honk: 4, reflect: 5, splash: 6, surge: 7, dive: 8 } as const;
export const abilities = [
  { room: "MAP1_1", summary: "swim faster", name: "Skim", effect: "Full speed in water." },
  { room: "MAP1_2", summary: "Shift dash", name: "Dash", effect: "Shift bursts forward through danger." },
  { room: "FORD", summary: "dash attack", name: "Wing edge", effect: "Dashing through an enemy cuts it." },
  { room: "RUINS", summary: "Q volley", name: "Flight feathers", effect: "Q fires a fan of feathers." },
  { room: "MAP2", summary: "stun enemies", name: "Honk", effect: "Stun nearby enemies and break guards." },
  { room: "CHANNEL", summary: "reflect shots", name: "Reflect", effect: "Honk to return nearby shots." },
  { room: "LAGOON", summary: "F in water", name: "Splash", effect: "F hits nearby foes while swimming." },
  { room: "SPRING", summary: "beat rapids", name: "Surge", effect: "Swim upstream against fast currents." },
  { room: "SHELF", summary: "deep water", name: "Dive", effect: "Swim through dark blue water." },
];

// Separate upgrade paths let players explore without skipping a base move.
const previousMove = new Map<number, number>([
  [moveIndex.edge, moveIndex.dash],
  [moveIndex.volley, moveIndex.edge],
  [moveIndex.reflect, moveIndex.honk],
  [moveIndex.splash, moveIndex.skim],
  [moveIndex.surge, moveIndex.splash],
  [moveIndex.dive, moveIndex.surge],
]);

export function missingMove(p: Progress, index: number): number | undefined {
  const prerequisite = previousMove.get(index);
  if (prerequisite === undefined || knowsMove(p, prerequisite)) return;
  return missingMove(p, prerequisite) ?? prerequisite;
}

export function knowsMove(p: Progress, index: number): boolean {
  const room = abilities[index].room;
  return (p.opened.has(room) || !!p.startingMoves?.has(room)) && missingMove(p, index) === undefined;
}

export function chestRequirement(p: Progress, id: string) {
  const index = abilities.findIndex(a => a.room === id);
  if (index < 0 || knowsMove(p, index)) return "";
  const needed = missingMove(p, index);
  if (needed === undefined) return "";
  const a = abilities[needed];
  return "Need " + a.name + " · " + locations[a.room];
}

export function skillHint(p: Progress, index: number) {
  const base = previousMove.get(index);
  if (base !== undefined && !knowsMove(p, base)) return "Need " + abilities[base].name;
  return locations[abilities[index].room];
}

export const crossings: Record<string, string> = {
  FALLS: "FERRY", RUINS: "PRESS", BASIN: "WEIR", SPUR: "KILN",
};
export const courses = Object.values(crossings);
export const hearts = new Set(["REEDS", "CROWN", "TRENCH", "DELTA", "BANK", "FALLS", "PASS"]);

export function treasure(id: string) {
  if (spillways[id]) return spillways[id] + " · tributary";
  if (id === "VAULT") return "Golden egg · +2 max hearts";
  if (hearts.has(id)) return "+1 max heart";
  return abilities.find(a => a.room === id)?.name ?? "Restore all hearts";
}

// Combat difficulty scales enemy stats, never the number of clears required.
const difficulty: Record<string, number> = {
  FACE: 6, PASS: 6, TOR: 6, PEAK: 6,
  FALLS: 4, RUINS: 4, BASIN: 4, SPUR: 4,
  GROVE: 2, BEND: 2, BANK: 2, QUARRY: 2,
  MILL: 2, CHANNEL: 2, VAULT: 4,
};

export function tier(id: string) {
  if (waterways.has(id)) return ["LAGOON", "SPRING", "REEDS", "CHUTE", "SHELF"].includes(id) ? 2 : 4;
  return difficulty[id] ?? 0;
}

export const terrainNames: Record<string,string> = {
  ice:"Ice · long slides", peat:"Peat · slow footing", cinder:"Embers · dash across",
  shingle:"Shingle · fast footing", litter:"Leaves · quick steps", paving:"Paving · fast footing",
};

// Each tributary lifts one more row of river seals, in any collection order.
export const riverGates = [
  { rooms: courses, title: "Four crossing routes", color: "#61dcf6" },
  { rooms: ["FACE", "PASS"], title: locations.FACE + " + " + locations.PASS, color: "#99a6ff" },
  { rooms: ["TOR"], title: locations.TOR, color: "#e4a1ff" },
  { rooms: ["PEAK"], title: locations.PEAK, color: "#ffbc54" },
];

export interface Progress {
  visited?: Set<string>;
  startingMoves?: Set<string>;
  opened: Set<string>;
  bridges: Set<string>;
  rivers: number;
}

const midlands = new Set(["GROVE", "BEND", "BANK", "QUARRY", "MILL", "CHANNEL"]);

export function riverUnlock(p: Progress) {
  const area = riverGates[p.rivers - 1].title;
  if (p.rivers === 1 && !knowsMove(p, moveIndex.edge))
    return "4 crossing seals lifted · need " + abilities[moveIndex.edge].name;
  if (p.rivers === 4) {
    const remaining = courses.filter(id => !p.bridges.has(id)).length;
    if (remaining) return "Summit seal lifted · " + remaining + (remaining === 1 ? " bell left" : " bells left");
  }
  return area + " unlocked!";
}

export function gateState(from: string, to: string, p: Progress) {
  const level = riverGates.findIndex(group => group.rooms.includes(to)) + 1;
  const seen = p.visited?.has(to);
  const state = (kind: "route" | "river" | "bell" | "skill", lock = "") => ({
    kind, lock, level, fresh: !lock && !seen && kind !== "route",
  });
  // Let existing saves revisit rooms they reached before the seals were added.
  // The final boss always requires every tributary and crossing.
  if (level > p.rivers && (to === "PEAK" || !seen))
    return state("river", "Tributaries " + p.rivers + "/" + level);
  if (to === "PEAK") {
    const count = courses.filter(id => p.bridges.has(id)).length;
    if (count < courses.length) return state("bell", "Crossing bells " + count + "/4");
  }
  if (to === "VAULT" && !p.bridges.has("MILL")) return state("bell", "Ring the mill bell");
  if (crossings[to] && !p.bridges.has(crossings[to])) return state("bell", "Via " + locations[crossings[to]]);
  if (courses.includes(to) && crossings[from] === to && !p.bridges.has(to))
    return state("bell", "Enter from the south");
  const challenge = courses.includes(to) || to === "MILL";
  const skill = challenge ? moveIndex.edge : midlands.has(to) ? moveIndex.skim : undefined;
  if (skill !== undefined && !knowsMove(p, skill)) {
    const need = abilities[missingMove(p, skill) ?? skill];
    return state("skill", need.name + " · " + locations[need.room]);
  }
  if ((to === "WEIR" || to === "KILN") && !knowsMove(p, moveIndex.dive) && !p.bridges.has(to)) {
    const need = abilities[missingMove(p, moveIndex.dive) ?? moveIndex.dive];
    return state("skill", need.name + " · " + locations[need.room]);
  }
  if (level) return state("river");
  if (crossings[to] || to === "VAULT") return state("bell");
  return state(skill !== undefined && (to === "MILL" || !midlands.has(from)) ? "skill" : "route");
}

export function gateLock(from: string, to: string, progress: Progress) {
  return gateState(from, to, progress).lock;
}
