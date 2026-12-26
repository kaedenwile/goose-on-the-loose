import { atlas, atlasReady, drawGround } from "./scenery.ts";
import './style.css'
import { DoorTile, GameMap } from "./map.ts";

import { FPS, framesByState, Goose, GooseDirection, GooseState } from "./goose.ts";
import { Dude } from "./dude.ts";
import { UNIT } from "./const.ts";
import { doPhysics } from "./physics.ts";

let maps: Record<string, GameMap>;
let keys: Record<string, boolean> = {};
let pressed: Record<string, boolean> = {};
window.addEventListener("keydown", (ev) => {
  if (!keys[ev.code]) pressed[ev.code] = true;
  keys[ev.code] = true;
})
window.addEventListener("keyup", (ev) => {
  keys[ev.code] = false;
})

const canvas = document.querySelector<HTMLCanvasElement>('#game')!
let gameMap: GameMap;
let characterPos: { x: number, y: number };
const goose = new Goose();
let dudes: Dude[];

let lastTimestamp: DOMHighResTimeStamp = 0;
function gameLoop(timestamp: DOMHighResTimeStamp) {
  if (!lastTimestamp) {
    lastTimestamp = timestamp;
  }

  const dt = (timestamp - lastTimestamp) / 1000;

  dudes.forEach(dude => dude.step(gameMap, dt));

  const move = handleInput(timestamp);
  physics(dt, move);
  draw(timestamp);
  lastTimestamp = timestamp;

  requestAnimationFrame(gameLoop);
}

function handleInput(timestamp: DOMHighResTimeStamp) {
  const direction = { x: 0, y: 0 };

  if (keys["KeyW"]) {
    direction.y -= 1;
  }

  if (keys["KeyS"]) {
    direction.y += 1;
  }

  if (keys["KeyA"]) {
    direction.x -= 1;
  }

  if (keys["KeyD"]) {
    direction.x += 1;
  }

  // normalize direction
  if (direction.x !== 0 && direction.y !== 0) {
    direction.x *= Math.SQRT1_2;
    direction.y *= Math.SQRT1_2;
  }

  if (direction.x < 0) {
    goose.facing = GooseDirection.Left;
  } else if (direction.x > 0) {
    goose.facing = GooseDirection.Right;
  }

  if (pressed["Space"]) {
    goose.setState(GooseState.HonkingStart, timestamp, true);
    direction.x = 0;
    direction.y = 0;
    dudes.forEach(dude => dude.flee(characterPos));
  } else if ([GooseState.HonkingStart, GooseState.Honking, GooseState.HonkingEnd].includes(goose.state)) {
    direction.x = 0;
    direction.y = 0;

    if (goose.state === GooseState.HonkingStart && timestamp - goose.stateStart > FPS * framesByState[GooseState.HonkingStart].length - 1) {
      goose.setState(GooseState.Honking, timestamp);
    } else if (goose.state === GooseState.Honking && !keys["Space"]) {
      goose.setState(GooseState.HonkingEnd, timestamp);
    } else if (goose.state === GooseState.HonkingEnd && timestamp - goose.stateStart > FPS * framesByState[GooseState.HonkingEnd].length - 1) {
      goose.setState(GooseState.Standing, timestamp);
    }
  } else if (direction.x || direction.y) {
    goose.setState(GooseState.Walking, timestamp);
  } else {
    goose.setState(GooseState.Standing, timestamp);
  }

  pressed = {};
  return direction;
}


function physics(dt: number, move: { x: number, y: number }) {
  const tile = gameMap.tileAt(characterPos);
  const newPos = doPhysics(gameMap, dt, characterPos, move, goose.footprint);

  characterPos.x = newPos.x;
  characterPos.y = newPos.y;

  // Try and go through doors
  if (tile instanceof DoorTile) {
    const { mapId, at: {x, y} } = gameMap.doorPaths[tile.doorId]
    enterMap(maps[mapId], x, y);
  }
}

const ctx = canvas.getContext("2d")!;

function draw(timestamp: DOMHighResTimeStamp) {
  const offset = {
    x: Math.round(canvas.width / 2 - characterPos.x * UNIT),
    y: Math.round(canvas.height / 2 - characterPos.y * UNIT),
  };

  const { layers, shadow } = drawGround(ctx, gameMap, offset, timestamp, characterPos);
  for (const dude of dudes) {
    shadow(offset.x + dude.position.x * UNIT, offset.y + dude.position.y * UNIT, UNIT);
    layers.push({ y: dude.position.y + 0.5, draw: () => dude.draw(ctx, offset) });
  }
  const swimming = gameMap.tileAt(characterPos).terrain === "water";
  if (!swimming) shadow((canvas.width - UNIT) / 2, canvas.height / 2 - UNIT * 0.72, UNIT * 0.72);
  layers.push({ y: characterPos.y, draw: () => goose.draw(ctx, timestamp, swimming, atlas) });
  layers.sort((a, b) => a.y - b.y).forEach(layer => layer.draw());
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener("resize", resize);
resize();

function enterMap(map: GameMap, x = map.start.x, y = map.start.y) {
  gameMap = map;
  characterPos = { x: x + 0.5, y: y + 0.5 };
  dudes = gameMap.dudeSpawns.map(pos => new Dude(Math.floor(Math.random() * 2) as 0 | 1, { ...pos }));
}

async function start() {
  maps = Object.fromEntries(await Promise.all([
    "MAP1_1",
    "MAP1_2",
    "MAP1_3",
    "MAP2",
  ].map(async (map) => [map, new GameMap(await (await fetch(`/levels/${map}.txt`)).text())])));
  await atlasReady;
  enterMap(maps.MAP1_1);
  requestAnimationFrame(gameLoop);
}

start();
