import { mobile } from "./touch.ts";
import { opening } from "./field-guide.ts";
import { locations, required, spillways } from "./world.ts";
import './style.css';
import { atlas, atlasReady, drawGround } from "./scenery.ts";
import { DoorTile, GameMap, type Point } from "./map.ts";
import { Goose, GooseDirection, GooseState } from "./goose.ts";
import { Dude } from "./dude.ts";
import { UNIT } from "./const.ts";
import { Combat, Encounter, gap } from "./combat.ts";
import { drawBattle, drawHUD } from "./battle-view.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;
const goose = new Goose();
const held = new Set<string>();
const pressed = new Set<string>();
const maps: Record<string, GameMap> = {};
const rooms: Record<string, Encounter> = {};
const visited = new Set<string>();
let fight = new Combat();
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
  if (!title && current && !fight.won && fight.health) overview = true;
}
window.addEventListener("blur", suspend);

let title = true;
const checkpoint = "goose.low-water.v1";
interface Save {
  id: string; entry: Point; cleared: string[]; seen: string[];
  health: number; hearts: number; kills: number;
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
  if (fight.won || !fight.health) {
    if (fight.won) {
      saved = undefined;
      try { localStorage.removeItem(checkpoint); } catch { /* Storage disabled */ }
    }
    return;
  }
  saved = {
    id: current, entry: entrance, cleared: [...fight.victories], seen: [...visited],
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
  saved.seen.forEach(id => visited.add(id));
  fight.maxHealth = saved.hearts;
  fight.health = saved.health;
  fight.kills = saved.kills;
  enter(saved.id, { x: saved.entry.x - 0.5, y: saved.entry.y - 0.5 });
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
  resize();
  visited.add(id);
  entrance = { x: dest.x + 0.5, y: dest.y + 0.5 };
  player = { ...entrance };
  const map = maps[id];
  rooms[id].reset();
  fight.enter();
  if (firstVisit && required(id) > 0) {
    const band = required(id);
    fight.announce(band === 2 ? "Silver coats attack twice. Watch their feet." :
      band === 4 ? "The channel bed is dry. Iron tracks lead north." :
      "The road ends above the dam. Eggs are already cracking below.", 3.4);
  }
  if (firstVisit && spillways[id]) fight.announce("Drive the pack off the " + spillways[id].toLowerCase() + " to release the water.", 4);
  if (firstVisit && id === "PEAK") fight.announce("Break the dam · a full charge turns aside your wing", 4);
  visitors = map.dudeSpawns.map((pos, i) => new Dude(i % 2 as 0 | 1, { ...pos }));
}

// Only deliberate movement can take a door. A charge must not knock
// the player out of a boss fight or restore all the boss's health.
function crossing(before: Point) {
  return Math.abs(player.x - before.x) <= 0.35 && Math.abs(player.y - before.y) <= 0.35;
}

function restart() {
  fight = new Combat();
  visited.clear();
  engaged = false;
  for (const [id, map] of Object.entries(maps)) rooms[id] = new Encounter(map);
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
  if (pressed.has("KeyM") || pressed.has("Escape")) overview = !overview;
  if (overview) {
    if (pressed.has("KeyN")) {
      title = true;
      overview = false;
      restart();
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
  const honk = pressed.has("KeyE") && fight.pulse <= 0;
  const attack = held.has("Space") || mobile.held("Space") || pressed.has("Space");
  const dodge = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
  const before = { ...player };
  const previous = fight.cleared;
  fight.step(rooms[current], player, { move: {x, y}, strike: attack, honk, dodge, volley: pressed.has("KeyQ") }, dt, goose.footprint);
  if (fight.cleared !== previous || fight.won) checkpointRun();
  const face = fight.swing > 0 ? Math.cos(fight.slash) : x;
  if (Math.abs(face) > 0.01) goose.facing = face < 0 ? GooseDirection.Left : GooseDirection.Right;
  const swinging = fight.swing > 0 || fight.pulse > 2.85;
  goose.setState(swinging ? GooseState.Honking : x || y ? GooseState.Walking : GooseState.Standing, time);
  for (const person of visitors) {
    if (honk && gap(player, { x: person.position.x + 0.5, y: person.position.y + 0.5 }) < 5)
      person.flee(player);
    person.step(map, dt);
  }
  const exit = map.tileAt(player);
  if (exit instanceof DoorTile && fight.health && !fight.won) {
    const path = map.doorPaths[exit.doorId];
    if (fight.hurt > 0 || fight.dash > 0 || !crossing(before) || (!x && !y)) {
      player = before;
      fight.dash = 0;
      return;
    }
    const minimum = required(path.mapId);
    if (minimum > fight.cleared) {
      player = before;
      fight.dash = 0;
      fight.announce("Pass closed · clear " + (minimum - fight.cleared) + " more areas", 2);
      return;
    }
    enter(path.mapId, path.at);
    checkpointRun();
  }
}

function draw(time: number) {
  if (mobile.enabled) {
    const screen = title ? "intro" : fight.won || !fight.health ? "result" : overview ? "guide" : "playfield";
    mobile.show(screen, !!saved, fight, current, rooms, visited, player);
    if (screen === "guide" || screen === "result") return;
  }
  if (title) {
    opening(ctx, !!saved, mobile.enabled);
    return;
  }
  const map = maps[current];
  const shake = fight.hurt > 0 ? Math.round(Math.sin(time * 0.14) * 20 * fight.hurt) : 0;
  const offset = {
    x: Math.round(canvas.width / 2 - player.x * UNIT) + shake,
    y: Math.round(canvas.height / 2 - player.y * UNIT),
  };
  const { layers, shadow } = drawGround(ctx, map, offset, time, player);
  for (const person of visitors) {
    shadow(offset.x + person.position.x * UNIT, offset.y + person.position.y * UNIT, UNIT);
    layers.push({ y: person.position.y + 0.5, draw: () => person.draw(ctx, offset) });
  }
  const swimming = map.tileAt(player).terrain === "water";
  if (!swimming) shadow((canvas.width - UNIT) / 2, canvas.height / 2 - UNIT * 0.72, UNIT * 0.72);
  layers.push({ y: player.y, draw() {
    ctx.save();
    if (fight.hurt > 0 && Math.floor(time / 68) % 2) ctx.globalAlpha = 0.55;
    ctx.translate(shake, fight.dash > 0 ? -5 : 0);
    goose.draw(ctx, time, swimming, atlas);
    ctx.restore();
  }});
  drawBattle(ctx, rooms[current], fight, offset, player, layers, time);
  layers.sort((a, b) => a.y - b.y).forEach(layer => layer.draw());
  if (!mobile.enabled) drawHUD(ctx, current, rooms, fight, visited, overview, player);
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
  const zoom = mobile.enabled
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
  await Promise.all(Object.keys(locations).map(async id => {
    const response = await fetch(`/levels/${id}.txt`);
    if (!response.ok) throw Error(`Could not load ${id}`);
    maps[id] = new GameMap(await response.text(), id);
  }));
  await atlasReady;
  mobile.bind(pressed, resize);
  restart();
  requestAnimationFrame(loop);
}

start();
