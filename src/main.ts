import { Crossing } from "./crossing.ts";
import { Mill } from "./mill.ts";
import { mobile } from "./touch.ts";
import { opening } from "./field-guide.ts";
import { moveIndex, missingMove, locations, tier, gateLock, courses, abilities, charts } from "./world.ts";
import './style.css';
import { atlas, atlasReady, drawGround } from "./scenery.ts";
import { wet, DoorTile, GameMap, placeRooms, type Point } from "./map.ts";
import { Goose, GooseDirection, GooseState } from "./goose.ts";
import { Dude } from "./dude.ts";
import { UNIT } from "./const.ts";
import { Combat, Encounter, gap } from "./combat.ts";
import { drawBattle, drawHUD } from "./battle-view.ts";

const practice = new URLSearchParams(location.search).has("mill");
let mill: Mill | undefined;
let crossing: Crossing | undefined;
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;
const goose = new Goose();
const held = new Set<string>();
const pressed = new Set<string>();
const sources: Record<string, string> = {};
const maps: Record<string, GameMap> = {};
const rooms: Record<string, Encounter> = {};
const visited = new Set<string>();
let fight = new Combat(visited);
let current = "";
let player: Point;
let entrance: Point;
let visitors: Dude[];
let overview = false;
let engaged = false;
let last = 0;

function releaseKeys() {
  mobile.reset();
  held.clear();
  pressed.clear();
}

window.addEventListener("keydown", ev => {
  if (ev.code === "Space" || ev.code.startsWith("Arrow")) ev.preventDefault();
  if (!ev.repeat && !held.has(ev.code)) pressed.add(ev.code);
  held.add(ev.code);
});
window.addEventListener("keyup", ev => held.delete(ev.code));
function suspend() {
  releaseKeys();
  if (!mill && !title && current && !fight.won && fight.health) overview = true;
}
window.addEventListener("blur", suspend);

let title = true;
const checkpoint = "goose.low-water.v1";
interface Save {
  legacyMoves?: boolean; startingMoves?: string[]; layout?: number;
  id: string; entry: Point; cleared: string[]; seen: string[];
  opened?: string[]; charts?: string[]; bridges?: string[]; keys?: [string, Point | null][];
  health: number; hearts: number; kills: number; millOpen?: boolean;
}

function readGame(): Save | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(checkpoint) || "null");
    if (data && locations[data.id] && data.cleared.every((id: string) => locations[id])
        && data.entry && data.health > 0 && data.hearts >= data.health) return data;
  } catch { /* A run can also be played without browser storage. */ }
}

let saved = readGame();
function checkpointRun() {
  if (practice) return;
  if (fight.won || !fight.health) {
    if (fight.won) {
      saved = undefined;
      try { localStorage.removeItem(checkpoint); } catch { /* Storage disabled */ }
    }
    return;
  }
  saved = {
    startingMoves: [...fight.startingMoves], layout: 6, id: current, entry: entrance, cleared: [...fight.victories], seen: [...visited],
    opened: [...fight.opened], charts: [...fight.charts], bridges: [...fight.bridges], keys: [...fight.keys],
    health: fight.health, hearts: fight.maxHealth, kills: fight.kills,
  };
  try { localStorage.setItem(checkpoint, JSON.stringify(saved)); } catch { /* Storage disabled */ }
}

function resume() {
  if (!saved) return;
  for (const id of saved.cleared) {
    fight.victories.add(id);
    rooms[id].foes = [];
  }
  // Retired healing chests no longer use keys. Carry converted chart
  // rewards forward for players who had already spent their key.
  for (const id of saved.opened ?? []) {
    if (maps[id]?.chest) fight.opened.add(id);
    if (charts[id]) fight.charts.add(id);
  }
  for (const id of saved.charts ?? []) if (charts[id]) fight.charts.add(id);
  for (const id of saved.bridges ?? []) fight.bridges.add(id);
  for (const [id, key] of saved.keys ?? []) {
    if (maps[id]?.chest) fight.keys.set(id, key);
  }
  if (saved.millOpen) fight.bridges.add("MILL");
  // Old runs keep equipment and hearts already earned. Return unclaimed
  // local keys to inventory, including those for the tributaries.
  if (!saved.opened) {
    const legacyClears = saved.cleared.length;
    [moveIndex.skim, moveIndex.edge, moveIndex.volley].forEach((index, i) => {
      if (legacyClears >= 2 * (i + 1)) fight.opened.add(abilities[index].room);
    });
    for (const id of saved.cleared) {
      if (!fight.opened.has(id) && maps[id].chest) fight.keys.set(id, null);
    }
  }
  // Version 5 bundled reflection with Honk. Earlier runs started with both
  // plus Dash. Preserve these without spending any chest keys.
  const starting = fight.startingMoves;
  for (const room of saved.startingMoves ?? []) starting.add(room);
  if (saved.legacyMoves || (saved.layout ?? 0) < 5) {
    starting.add(abilities[moveIndex.dash].room);
    starting.add(abilities[moveIndex.honk].room);
    starting.add(abilities[moveIndex.reflect].room);
  }
  if ((saved.layout ?? 0) < 6) {
    if (fight.opened.has(abilities[moveIndex.honk].room)) starting.add(abilities[moveIndex.reflect].room);
    // Older chests could be opened out of order. Restore their base moves.
    abilities.forEach((a, i) => {
      if (!fight.opened.has(a.room)) return;
      let needed = missingMove(fight, i);
      while (needed !== undefined) {
        starting.add(abilities[needed].room);
        needed = missingMove(fight, i);
      }
    });
    const reflectRoom = abilities[moveIndex.reflect].room;
    if (fight.victories.has(reflectRoom) && !fight.opened.has(reflectRoom)) fight.keys.set(reflectRoom, null);
  }
  for (const id of saved.seen) if (locations[id]) visited.add(id);
  if (fight.millOpen) visited.add("MILL");
  fight.maxHealth = saved.hearts;
  fight.health = saved.health;
  fight.kills = saved.kills;
  const map = maps[saved.id];
  const dest = { x: saved.entry.x - 0.5, y: saved.entry.y - 0.5 };
  if ((saved.layout ?? 0) < 3) {
    // Layout 2 included the removed west wing. Older pond saves already
    // use the original coordinates. Keep returning players on the main shore.
    if (saved.layout === 2 && saved.id === "MAP1_1") dest.x -= 26;
    if (!saved.layout && saved.id === "BEND") dest.y += 14;
    // Older exits could leave the checkpoint inside a wall or another gate.
    const tile = map.tileAt({ x: dest.x + 0.5, y: dest.y + 0.5 });
    if (tile.barrier || tile instanceof DoorTile) {
      const spawn = { x: dest.x + 0.5, y: dest.y + 0.5 };
      const gate = Object.values(map.gates).sort((a, b) => gap(a, spawn) - gap(b, spawn))[0];
      const dx = gate.direction === "Right" ? -1 : gate.direction === "Left" ? 1 : 0;
      const dy = gate.direction === "Down" ? -1 : gate.direction === "Up" ? 1 : 0;
      dest.x = gate.x - 0.5 + dx;
      dest.y = gate.y - 0.5 + dy;
    }
  }
  // The old upper valley is now separated from the south by four courses.
  // Spawn legacy runs beside a southern gate so they can reach every bell.
  if (!saved.bridges && tier(saved.id) >= 4) {
    const oldRoom = saved.id;
    const course = courses.find(id => maps[id].doorPaths["2"].mapId === oldRoom) ?? "PRESS";
    const south = maps[course].doorPaths["1"];
    enter(south.mapId, south.at);
    fight.announce("The north routes changed · ring the four crossing bells", 5);
  } else if (saved.id === "MILL" && !fight.millOpen && dest.x >= 6) {
    enter("MILL");
  } else if (saved.id === "PEAK" && gateLock("", "PEAK", fight)) {
    enter("MAP1_1");
  } else enter(saved.id, dest);
}

canvas.addEventListener("pointerdown", (event) => {
  if (!title || mobile.enabled) return;
  const bounds = canvas.getBoundingClientRect();
  const unit = Math.min(canvas.width / 1250, canvas.height / 730);
  const x = ((event.clientX - bounds.left) * canvas.width / bounds.width - Math.round(canvas.width * .078)) / unit;
  const y = ((event.clientY - bounds.top) * canvas.height / bounds.height - Math.round(canvas.height * .48)) / unit;
  if (y < 181 || y > 234) return;
  if (x >= 4 && x <= 236) pressed.add("Enter");
  if (saved && x >= 258 && x <= 384) pressed.add("KeyN");
});

function enter(id: string, dest = maps[id].start) {
  const firstVisit = !visited.has(id);
  current = id;
  crossing = courses.includes(id) ? new Crossing(maps[id], fight.bridges.has(id)) : undefined;
  mill = id === "MILL" ? new Mill(maps.MILL, practice || fight.hasSkill(moveIndex.edge), fight.millOpen) : undefined;
  document.body.classList.toggle("mill", !!mill);
  if (!mobile.enabled && !mill) document.getElementById("touch")!.hidden = true;
  resize();
  visited.add(id);
  entrance = { x: dest.x + 0.5, y: dest.y + 0.5 };
  player = { ...entrance };
  const map = maps[id];
  rooms[id].reset();
  fight.enter();
  if (mill) {
    fight.aim = dest.x < 6 ? 0 : Math.PI;
    goose.facing = dest.x < 6 ? GooseDirection.Right : GooseDirection.Left;
  }
  if (crossing) {
    fight.aim = crossing.initialAim;
    goose.facing = fight.aim === 0 ? GooseDirection.Right : GooseDirection.Left;
  }
  if (firstVisit && id === "CHANNEL") fight.announce("South for Splash · follow the white wakes", 5);
  else if (firstVisit && id === "MAP1_1") fight.announce(mobile.enabled ? "Strike to fight · Use to open chests" : "Strike with Space · E opens chests", 4);
  else if (rooms[id].foes.some(foe => foe.title)) fight.announce("Defeat the keeper and its pack to claim the key", 3);
  else if (firstVisit && id === "ABYSS") fight.announce("Broodfish call fry · use Splash before they swarm", 4);
  else if (firstVisit && id === "SHELF") fight.announce("Clear the reef for Dive · Splash thins the shoal", 4);
  else if (firstVisit && id === "SPRING") fight.announce("Defeat the shoal to claim Surge", 4);
  else if (firstVisit && id === "LAGOON") fight.announce("Clear the lagoon for Splash · seek Surge to the west", 5);
  else if (firstVisit && id === "CHUTE") fight.announce("Strong current · find Surge west of " + locations.LAGOON, 4);
  else if (firstVisit && id === "GROTTO") fight.announce("Deep channels meet here · follow the blue lights", 4);
  else if (firstVisit && id === "PEAK") fight.announce("Break the dam · a full charge turns aside your wing", 4);
  visitors = map.dudeSpawns.map((pos, i) => new Dude(i % 2 as 0 | 1, { ...pos }));
}

// Only deliberate movement can take a door. A charge must not knock
// the player out of a boss fight or restore all the boss's health.
function deliberate(before: Point) {
  return Math.abs(player.x - before.x) <= 0.35 && Math.abs(player.y - before.y) <= 0.35;
}

function restart() {
  fight = new Combat(visited);
  visited.clear();
  engaged = false;
  // Bridge decks replace water tiles for one run. A fresh campaign must
  // start with the original gaps, including after a trip to the title.
  for (const [id, file] of Object.entries(sources)) {
    maps[id] = new GameMap(file, id);
    rooms[id] = new Encounter(maps[id]);
  }
  placeRooms(maps);
  enter("MAP1_1");
}

function update(dt: number, time: number) {
  if (title) {
    if (pressed.has("KeyN") || pressed.has("Enter") || pressed.has("Space") || pressed.has("KeyW") || pressed.has("KeyD") || pressed.has("KeyA") || pressed.has("KeyS")) {
      if (saved && !pressed.has("KeyN")) resume();
      title = false;
      overview = false;
      checkpointRun();
    }
    return;
  }
  if (fight.won || !fight.health) {
    if (pressed.has("KeyR")) {
      if (fight.won) { restart(); checkpointRun(); }
      else {
        fight.health = fight.maxHealth;
        enter(current, { x: entrance.x - 0.5, y: entrance.y - 0.5 });
      }
    }
    return;
  }
  if ((!practice && pressed.has("KeyM")) || (pressed.has("Escape") && (!mill || overview))) {
    overview = !overview;
    return;
  }
  if (overview) {
    if (pressed.has("KeyN")) {
      title = true;
      overview = false;
      restart();
    }
    return;
  }
  if (crossing && pressed.has("KeyR")) {
    enter(current, { x: entrance.x - 0.5, y: entrance.y - 0.5 });
    return;
  }
  if (mill && (pressed.has("KeyR") || pressed.has("Escape"))) {
    if (pressed.has("Escape")) {
      if (practice) location.assign(location.pathname);
      else {
        const from = maps.MILL.doorPaths[entrance.y < 2 ? "2" : "1"];
        enter(from.mapId, from.at);
        checkpointRun();
      }
    } else if (mill.unlocked) {
      mill.beginRace(player, fight);
      goose.facing = GooseDirection.Right;
    } else {
      enter("MILL", { x: entrance.x - 0.5, y: entrance.y - 0.5 });
    }
    return;
  }
  if (!engaged) {
    if (pressed.has("KeyM") || pressed.has("Escape") || (!pressed.size && !held.size && !mobile.moving())) return;
    engaged = true;
  }
  if (fight.freeze > 0) {
    fight.freeze -= dt;
    if (!pressed.size) return;
  }
  const map = maps[current];
  const down = (a: string, b: string) => Number(held.has(a) || held.has(b));
  let x = down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft");
  let y = down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp");
  if (mobile.moving()) {
    ({ x, y } = mobile.move);
  } else if (x && y) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  const honk = pressed.has("KeyE");
  const callReady = honk && fight.hasSkill(moveIndex.honk) && fight.pulse <= 0;
  const attack = held.has("Space") || mobile.held("Space") || pressed.has("Space");
  const dodge = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
  const before = { ...player };
  const previous = fight.revision;
  fight.step(rooms[current], player, { move: {x, y}, strike: attack, honk, dodge, volley: pressed.has("KeyQ"), splash: pressed.has("KeyF") }, dt, goose.footprint);
  if (mill) {
    mill.step(dt, player, fight, honk);
    if (mill.unlocked && !fight.millOpen) {
      fight.bridges.add("MILL");
      entrance = { x: maps.MILL.start.x + 0.5, y: maps.MILL.start.y + 0.5 };
      checkpointRun();
    }
  }
  crossing?.step(dt, player, fight, honk);
  if (fight.revision !== previous || fight.won) checkpointRun();
  const face = fight.swing > 0 ? Math.cos(fight.slash) : x;
  if (Math.abs(face) > 0.01) goose.facing = face < 0 ? GooseDirection.Left : GooseDirection.Right;
  const swinging = fight.swing > 0 || fight.pulse > 2.85;
  goose.setState(swinging ? GooseState.Honking : x || y ? GooseState.Walking : GooseState.Standing, time);
  for (const person of visitors) {
    if (callReady && gap(player, { x: person.position.x + 0.5, y: person.position.y + 0.5 }) < 5)
      person.flee(player);
    person.step(map, dt);
  }
  const exit = map.tileAt(player);
  if (exit instanceof DoorTile && fight.health && !fight.won) {
    const path = map.doorPaths[exit.doorId];
    if (fight.hurt > 0 || fight.dash > 0 || !deliberate(before) || (!x && !y)) {
      player = before;
      fight.dash = 0;
      return;
    }
    const lock = gateLock(current, path.mapId, fight);
    if (practice) {
      location.assign(location.pathname);
      return;
    }
    if (lock) {
      player = before;
      fight.dash = 0;
      fight.announce(lock, 2);
      return;
    }
    enter(path.mapId, path.at);
    checkpointRun();
  }
}

function draw(time: number) {
  if (mill && !mobile.enabled && overview) {
    document.getElementById("touch")!.hidden = true;
  } else if (mobile.enabled || mill) {
    const screen = title ? "intro" : fight.won || !fight.health ? "result" : overview ? "guide" : "playfield";
    mobile.show(screen, !!saved, fight, current, rooms, visited, player, mill);
    if (screen === "guide" || screen === "result") return;
  }
  if (title) {
    opening(ctx, !!saved, mobile.enabled);
    return;
  }
  const map = maps[current];
  const shake = fight.hurt > 0 ? Math.round(Math.sin(time * 0.14) * 20 * fight.hurt) : 0;
  const camera = (mill ?? crossing)?.camera(player, canvas.width / UNIT, canvas.height / UNIT) ?? player;
  const offset = {
    x: Math.round(canvas.width / 2 - camera.x * UNIT) + shake,
    y: Math.round(canvas.height / 2 - camera.y * UNIT),
  };
  const { layers, shadow } = drawGround(ctx, map, offset, time, player);
  crossing?.draw(ctx, offset);
  mill?.draw(ctx, offset, time, layers);
  for (const person of visitors) {
    shadow(offset.x + person.position.x * UNIT, offset.y + person.position.y * UNIT, UNIT);
    layers.push({ y: person.position.y + 0.5, draw: () => person.draw(ctx, offset) });
  }
  const swimming = wet(map.tileAt(player));
  const px = offset.x + player.x * UNIT, py = offset.y + player.y * UNIT;
  if (!swimming) shadow(px - UNIT / 2, py - UNIT * 0.72, UNIT * 0.72);
  layers.push({ y: player.y, draw() {
    ctx.save();
    if (fight.hurt > 0 && Math.floor(time / 68) % 2) ctx.globalAlpha = 0.55;
    ctx.translate(px - canvas.width / 2, py - canvas.height / 2 - (fight.dash > 0 ? 5 : 0));
    goose.draw(ctx, time, swimming, atlas);
    ctx.restore();
  }});
  drawBattle(ctx, rooms[current], fight, offset, player, layers, time, goose.facing === GooseDirection.Right, mobile.enabled);
  layers.sort((a, b) => a.y - b.y).forEach(layer => layer.draw());
  if (!mobile.enabled && (!mill || overview)) drawHUD(ctx, current, rooms, fight, visited, overview, player);
}

function loop(time: number) {
  const dt = Math.min(0.05, (time - (last || time)) / 1000);
  update(dt, time);
  pressed.clear();
  draw(time);
  last = time;
  requestAnimationFrame(loop);
}

function resize() {
  // Keep a full charge visible when the boss winds up, even on a laptop.
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const summit = current === "PEAK";
  const zoom = mill ? Math.max(900 / height, 780 / width) : crossing ? Math.max(900 / height, 880 / width) : mobile.enabled
    ? Math.max((summit ? 900 : 680) / Math.min(width, height), Math.min(2, window.devicePixelRatio))
    : Math.max(1, (summit ? 1160 : 700) / height, (summit ? 1300 : 960) / width);
  canvas.width = Math.round(width * zoom);
  canvas.height = Math.round(height * zoom);
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener("resize", () => { mobile.reset(); resize(); });
new ResizeObserver(resize).observe(canvas);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspend();
});
resize();

async function start() {
  const levels = practice ? ["MILL"] : Object.keys(locations);
  await Promise.all(levels.map(async id => {
    const response = await fetch(`/levels/${id}.txt`);
    if (!response.ok) throw Error(`Could not load ${id}`);
    sources[id] = await response.text();
  }));
  await atlasReady;
  mobile.bind(pressed, resize);
  if (practice) {
    document.body.classList.add("practice");
    title = false;
    engaged = true;
    fight.startingMoves.add(abilities[moveIndex.dash].room);
    maps.MILL = new GameMap(sources.MILL, "MILL");
    maps.MILL.gates = {};
    rooms.MILL = new Encounter(maps.MILL);
    enter("MILL");
    document.title = "Old Mill · " + document.title;
  } else restart();
  requestAnimationFrame(loop);
}

start();
