// The field map is laid out north to south, four areas per row.
export const locations: Record<string, string> = {
  FACE: "West Face", PASS: "Long Pass", TOR: "Split Tor", PEAK: "The Summit",
  FALLS: "The Falls", RUINS: "Old Ramparts", BASIN: "The Basin", SPUR: "East Spur",
  GROVE: "Oak Hollow", BEND: "River Bend", BANK: "Low Banks", QUARRY: "The Quarry",
  MAP2: "West Court", FORD: "Stone Ford", ISLES: "The Isles", DIKE: "The Dike",
  MAP1_2: "Narrows", MAP1_1: "Goose Pond", MAP1_3: "South Shore", DELTA: "The Delta",
};

export const regions: Record<string, string> = {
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
  DELTA: "coast",
};

export const spillways: Record<string, string> = {
  DIKE: "Tide lock",
  BEND: "West channel",
  BASIN: "Reservoir",
  TOR: "Snowmelt",
};

export const abilities = [
  { at: 2, summary: "swim faster", name: "Skim", effect: "Full speed in water. The midlands are open." },
  { at: 4, summary: "dash attack", name: "Wing edge", effect: "Dashing through an enemy cuts it. The upper valley is open." },
  { at: 6, summary: "Q volley", name: "Flight feathers", effect: "Q fires a fan of feathers. The summit road is open." },
];

export function required(id: string) {
  const row = Math.floor(Object.keys(locations).indexOf(id) / 4);
  return Math.max(0, 6 - row * 2);
}

export const marks = ["The pond", "The midlands", "The upper valley", "The summit road"];

export const terrainNames: Record<string,string> = {
  ice:"Ice · long slides", peat:"Peat · slow footing", cinder:"Embers · dash across",
  shingle:"Shingle · fast footing", litter:"Leaves · quick steps", paving:"Paving · fast footing",
};
