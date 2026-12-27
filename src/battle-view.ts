import { fieldMap, campaignHUD, epilogue } from "./field-guide.ts";
import { moveIndex, chestRequirement, locations, gateState, riverGates, riverUnlock, spillways, treasure, abilities } from "./world.ts";
import { Combat, Encounter, type Enemy } from "./combat.ts";
import { UNIT } from "./const.ts";
import { wet, type Point } from "./map.ts";
import { frames } from "./park.ts";
import { atlas, type Layer } from "./scenery.ts";

type Context = CanvasRenderingContext2D;
type Frame = keyof typeof frames;
const ink = "#242337", ivory = "#fff3d5", amber = "#ffd669", red = "#ff554b", teal = "#6cebe0";
const homing = "#a353ff";
const sprites = { brood: "brood", fry: "fry", pike: "pike", fox: "vixen", adder: "snake", boar: "hog", boss: "tusk", wolf: "wolf", mink: "mink", crab: "crab", tortoise: "tortoise", heron: "heron", hawk: "hawk", moth: "moth", newt: "newt" };



function art(ctx: Context, name: Frame, x: number, y: number, scale: number) {
  const [u, v, w, h] = frames[name];
  ctx.drawImage(atlas, u, v, w, h, Math.round(x - w * scale / 2), Math.round(y - h * scale / 2), w * scale, h * scale);
}

function bar(ctx: Context, x: number, y: number, width: number, fill: number, color: string, height = 5) {
  ctx.fillStyle = ink;
  ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
  ctx.fillStyle = "#504457";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(width * Math.min(1, Math.max(0, fill))), height);
}

function ring(ctx: Context, x: number, y: number, radius: number, color: string, width: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function creature(ctx: Context, foe: Enemy, x: number, y: number, time: number, swimming: boolean) {
  const boss = foe.kind === "boss";
  const scale = boss ? 6 : foe.title ? 5 : foe.kind === "fry" ? 3 : ["adder", "moth", "hawk", "crab", "tortoise"].includes(foe.kind) ? 4 : 3;
  const wind = foe.mode === "wind";
  const rush = foe.mode === "rush";
  const walk = rush || (foe.mode === "seek" && (!swimming || foe.stride > 0));
  const beat = Math.floor(time / (rush ? 65 : walk ? 115 : 210)) % 8;
  const phase = swimming ? beat % 4 : Math.floor(walk && !foe.flying ? foe.stride * 4 : time / 220) % 4;
  const coat = ["", "", "grey", "iron"][foe.rank];
  const frame = (coat + sprites[foe.kind] + phase) as Frame;
  const height = frames[frame][3] * scale;
  if (foe.title) {
    ctx.fillStyle = ink;
    ctx.fillRect(x-18,y-height-23,36,20);
    ctx.fillStyle = amber;
    ctx.fillRect(x-15,y-height-12,30,6);
    for (const dx of [-15,-3,9]) ctx.fillRect(x+dx,y-height-20,6,8);
  }
  if (foe.rank > 1 || boss) {
    ctx.fillStyle = foe.rank === 3 || boss ? "#f56e42" : "#dbeafa";
    for (let i=0; i<foe.rank; i++) ctx.fillRect(x - foe.rank * 5 + i * 10, y - height - 5, 7, 5);
  }
  ctx.save();
  ctx.translate(x, y);
  const left = Math.cos(foe.aim) < 0;
  const facesLeft = foe.kind !== "pike";
  if (left !== facesLeft) ctx.scale(-1, 1);
  const lift = rush && !swimming ? Math.abs(Math.sin(foe.stride * 4)) * 9 : 0;
  if (foe.flying) ctx.translate(0, -14 + Math.round(6 * Math.sin(time/130)));
  if (wind) {
    ctx.translate(Math.round(Math.cos(time / 23) * 3), 0);
    ctx.scale(1.08, 0.85);
  }
  if (foe.mode === "recover") ctx.rotate(0.1);
  if (foe.kind === "tortoise" && foe.mode !== "recover") {
    ctx.fillStyle = "#a5daff";
    ctx.fillRect(-36,-33,4,29);
    ctx.fillRect(-32,-4,8,4);
  }
  if (foe.flash > 0) ctx.filter = "brightness(2.8)";
  else if (foe.furious) ctx.filter = "sepia(0.6) saturate(2.6)";
  if (swimming) {
    // Crop the walking feet at the waterline. The head rises before a strike.
    const [u, v, w, h] = frames[frame];
    const depth = foe.kind === "fry" ? 4 : foe.kind === "brood" ? 5 : foe.kind === "adder" ? 6 : foe.kind === "pike" ? 5 : 7;
    const rows = h - depth + (wind ? 2 : beat % 4 === 1 ? 1 : 0);
    ctx.drawImage(atlas, u, v, w, rows, -w * scale / 2, 10 - rows * scale, w * scale, rows * scale);
    ctx.filter = "none";
    const wake = (walk ? "stroke" + beat : "ripple" + beat % 4) as Frame;
    // Wakes in the atlas trail to the right.
    if (!facesLeft) ctx.scale(-1, 1);
    art(ctx, wake, 0, 10, 3);
  } else {
    const center = 18 - height / 2 - lift;
    art(ctx, frame, 0, center, scale);
    if (boss) art(ctx, (`ridge${foe.phase}${phase}` as Frame), 0, center - scale, scale);
  }
  ctx.restore();
  if (wind) {
    const top = y - height - (foe.title ? 30 : 7);
    ctx.fillStyle = foe.kind === "moth" ? homing : red;
    ctx.fillRect(x - 4, top - 16, 8, 12);
    ctx.fillRect(x - 4, top, 8, 6);
  }
  if (!boss && !foe.title && (foe.hp < foe.stats.hp || wind)) bar(ctx, x - 21, y - height + 8, 42, foe.hp / foe.stats.hp, red, 4);
}

function rewardLight(ctx: Context, id: string, x: number, y: number, time: number, age: number) {
  const pulse = Math.sin(time / 380);
  const blue = !!spillways[id];
  const progress = Math.min(1, age / 1.55);
  const flare = 1 - progress;
  const glow = ctx.createRadialGradient(x, y - 22, 3, x, y - 22, 62);
  glow.addColorStop(0, "#ffedb399");
  glow.addColorStop(0.46, blue ? "#70ffec8c" : "#ffca549c");
  glow.addColorStop(1, "#ffdc7100");
  ctx.save();
  ctx.globalAlpha = 0.79 + pulse * 0.08 + flare * 0.12;
  ctx.fillStyle = glow;
  ctx.fillRect(x - 68, y - 94, 136, 136);
  // The shafts start at the seam between the open lid and the lock.
  for (const side of [-1, 0, 1]) {
    const height = Math.round(10 + flare * 13 + 2 * Math.sin(time / 380 + side));
    ctx.fillStyle = blue ? "#b9fbff" : "#fff8b4";
    for (let i = 0; i < height; i++) {
      const span = 5 + Math.floor(i / 3);
      ctx.globalAlpha = (1 - i / height) * 0.46;
      ctx.fillRect(x + side * (14 + Math.floor(i*0.8)) - span, y - 15 - i*4, span*2, 4);
    }
  }
  ctx.restore();
  ctx.fillStyle = blue ? "#c0fdff" : "#fff9c1";
  ctx.fillRect(x - 26, y - 15, 52, 4);
  if (progress >= 1) return;

  const waterSkill = [moveIndex.splash, moveIndex.surge, moveIndex.dive].some(i => abilities[i].room === id);
  const icon = waterSkill ? "waveCrest" : id === "VAULT" ? "sunEgg" : blue ? "riverPearl" :
    abilities.some(a => a.room === id) ? "feather" : "heartDrop";
  // Rise quickly out of the lid, hover, then dissolve into the light.
  const rise = 1 - (1 - progress) ** 2;
  const opacity = Math.min(1, (1 - progress) * 3);
  ctx.save();
  ctx.globalAlpha = opacity;
  art(ctx, icon, x, y - 26 - Math.round(53 * rise), 3);
  ctx.fillStyle = ivory;
  for (let i = 0; i < 5; i++) {
    const t = (progress + i / 5) % 1;
    const px = x + (i % 2 ? 1 : -1) * (16 + i * 4);
    const py = y - 24 - Math.round(67 * t);
    const r = t > 0.3 && t < 0.65 ? 4 : 1;
    ctx.fillRect(px - r, py - 1, 2*r+2, 2);
    ctx.fillRect(px, py - 1 - r, 2, 2*r+2);
  }
  ctx.restore();
}

function chestPrompt(ctx: Context, x: number, bottom: number, title: string, detail: string, touch: boolean) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const scale = touch ? 1.35 : 1;
  ctx.font = "bold " + Math.round(16 * scale) + "px Menlo, monospace";
  const width = Math.min(ctx.canvas.width - 16,
    Math.ceil(Math.max(ctx.measureText(title).width, ctx.measureText(detail).width) + 28));
  const center = Math.round(Math.max(width / 2 + 8, Math.min(ctx.canvas.width - width / 2 - 8, x)));
  const height = Math.round((detail ? 52 : 33) * scale);
  const top = bottom - height;
  panel(ctx, Math.round(center - width / 2), top, width, height);
  ctx.fillStyle = amber;
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 6 + i*2, bottom + 2*i, 12 - 4*i, 2);
  ctx.fillText(title, center, top + 17 * scale, width-16);
  if (detail) {
    ctx.fillStyle = ivory;
    ctx.font = "bold " + Math.round(14*scale) + "px Menlo, monospace";
    ctx.fillText(detail, center, top + 36*scale, width-16);
  }
  ctx.restore();
}

// Paint on the same pixel grid as the wooden arches. River studs fill
// one at a time. Open gates keep their lintel when the bars retract.
function gateHardware(ctx: Context, x: number, y: number, state: ReturnType<typeof gateState>,
                      trim: string, rivers: number, bob: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(UNIT / 16, UNIT / 16);
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  if (state.lock) {
    for (const post of [-5, -2, 1, 4]) {
      box(post-1,-5,3,11,ink);
      box(post,-5,1,10,"#77778a");
      box(post,4,1,1,ivory);
    }
    box(-6,-1,12,3,ink);
    box(-6,0,12,1,"#a4574a");
    box(-3,-4,6,5,ink);
    box(-2,-3,4,4,ivory);
    box(-1,-2,2,3,ink);
    box(-4,-1,8,6,ink);
    box(-3,0,6,4,red);
    box(-3,0,6,1,"#ffac87");
    box(-1,1,2,2,ink);
  }
  box(-7,-10,14,5,ink);
  box(-6,-9,12,3,trim);
  box(-6,-9,12,1,ivory);
  if (state.kind === "river") {
    for (let i=0; i<state.level; i++) {
      const px = 4*i - 2*state.level + 1;
      box(px-1,-10,4,5,ink);
      box(px,-9,2,3,i < rivers ? trim : "#474059");
      if (i < rivers) box(px,-9,2,1,ivory);
    }
  } else if (state.kind === "bell") {
    box(-4,-11,8,7,ink);
    box(-2,-10,4,4,amber);
    box(-3,-7,6,1,ivory);
    box(-1,-6,2,1,amber);
  } else {
    for (const sign of [-1,1]) {
      const left = sign < 0 ? -5 : 1;
      box(left,-10,4,3,ink);
      box(left,-9,4,1,ivory);
      box(sign < 0 ? -4 : 1,-8,3,1,teal);
    }
  }
  if (state.fresh) {
    for (const side of [-1,1]) {
      const py = side * Math.round(bob/2);
      box(side*6-1,py,3,1,ivory);
      box(side*6,py-1,1,3,ivory);
      box(side*7,py+4,1,1,teal);
    }
  }
  ctx.restore();
}

export function drawBattle(ctx: Context, room: Encounter, fight: Combat, offset: Point, player: Point, layers: Layer[], time: number, facingRight: boolean, touch: boolean) {
  const X = (p: Point) => Math.round(offset.x + p.x * UNIT);
  const Y = (p: Point) => Math.round(offset.y + p.y * UNIT);
  const id = room.map.id;
  const chart = fight.pendingChart(room.map);
  if (chart) {
    const x = X(chart), y = Y(chart);
    const bob = Math.round(4 * Math.sin(time / 210));
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.drawImage(atlas, ...frames.shadow, x - 26, y + 4, 52, 16);
    ctx.restore();
    layers.push({ y: Infinity, draw() {
      art(ctx, "riverChart", x, y - 27 + bob, 3);
      ctx.fillStyle = amber;
      for (const side of [-1, 1]) {
        const py = y - 28 + side * Math.round(18 * Math.sin(time / 450));
        ctx.fillRect(x + side*34 - 5, py, 12, 3);
        ctx.fillRect(x + side*34, py - 5, 3, 12);
      }
    }});
  }
  const chest = room.map.chest;
  if (chest) {
    const open = fight.opened.has(id);
    const key = fight.keys.get(id);
    const x = X(chest), y = Y(chest);
    // The vault keeps its gold in two rows of old counting pans.
    if (id === "VAULT") {
      for (const side of [-1,1]) {
        for (let row=0; row<3; row++) {
          const u = x + side * (3.1 + row%2*0.6)*UNIT, v = y + (row-1)*UNIT;
          ctx.fillStyle = ink;
          ctx.fillRect(u-30,v-7,60,26);
          ctx.fillStyle = "#754135";
          ctx.fillRect(u-27,v-4,54,20);
          for (let i=0; i<6; i++) {
            const h = 1 + (i*7+row*3+side+5)%5;
            const left = u - 25 + (i%3)*17 + (i>2?5:0);
            for(let n=0;n<h;n++) {
              const top = v+(i>2?9:-1)-n*4;
              ctx.fillStyle = ink;
              ctx.fillRect(left-1,top-1,16,7);
              ctx.fillStyle = n%2 ? "#df8336" : "#ffbf46";
              ctx.fillRect(left,top,14,5);
              ctx.fillStyle = ivory;
              ctx.fillRect(left+2,top,6,2);
            }
          }
        }
      }
    }
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.drawImage(atlas, ...frames.shadow, x - 30, y + 4, 60, 20);
    ctx.restore();
    layers.push({ y: chest.y, draw() {
      art(ctx, open ? "cofferOpen" : "coffer", x, y - 10, 4);
      if (open && x > -68 && y > -45 && x < ctx.canvas.width + 68 && y < ctx.canvas.height + 96) {
        rewardLight(ctx, id, x, y, time, fight.rewardAge);
      }
    }});
    const held = key === null;
    if (held) {
      layers.push({ y: Infinity, draw() {
        const bob = Math.round(3 * Math.sin(time / 185));
        const height = wet(room.map.tileAt(player)) ? 58 : 70;
        art(ctx, "brassKey", X(player) + (facingRight ? 10 : -10),
          Y(player) - height - (fight.dash > 0 ? 5 : 0) + bob, 3);
      }});
    }
    const nearby = fight.nearChest(room.map, player);
    if ((!open && nearby) || (open && fight.chestMessage && fight.toast > 0)) {
      const use = fight.hasSkill(moveIndex.honk) ? "Honk to open" : touch ? "Use to open" : "E · Open chest";
      const lock = chestRequirement(fight, id);
      const hint = open ? fight.message : held ? (lock || use) :
        key ? "Pick up the gold key" : "Last enemy drops the key";
      let detail = open ? "" : fight.startingMoves.has(id) ? "Restore all hearts" : treasure(id);
      if (open && spillways[id]) detail = riverUnlock(fight);
      if (open && id === abilities[moveIndex.edge].room && fight.rivers && !fight.startingMoves.has(id)) detail = "Four crossing routes unlocked!";
      // Make space for a key above the goose when approaching from the north.
      const abovePlayer = Y(player) - (held ? 100 : 65);
      const aboveChest = y - (open ? 116 : 55);
      const bottom = Math.abs(X(player) - x) < 60 ? Math.min(aboveChest, abovePlayer) : aboveChest;
      layers.push({ y: Infinity, draw() {
        const subtitle = touch ? detail.replace(/^Shift /, "Dash ").replace(/^F /, "Splash ").replace(/^Q /, "Volley ") : detail;
        chestPrompt(ctx, x, bottom, hint, subtitle, touch);
      }});
    }
    if (key) {
      layers.push({ y: Infinity, draw() {
        const bob = Math.round(4 * Math.sin(time / 155));
        ring(ctx, X(key), Y(key), 21 + bob, amber, 3);
        art(ctx, "brassKey", X(key), Y(key) - 4 + bob, 3);
      }});
    }
  }
  if (spillways[room.map.id]) {
    const pos = room.map.station;
    const open = fight.opened.has(room.map.id);
    const sx = X(pos), sy = Y(pos);
    if (open) {
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = "#44b8c1";
        ctx.fillRect(sx + i * 13, sy - 27, 13, 55);
        ctx.fillStyle = "#c8ffed";
        ctx.fillRect(sx + i * 13, sy - 24 + ((time/22 + i*18 + 66) % 46), 13, 4);
      }
    }
    art(ctx, "sluice", sx, sy - 36, 3);
    if (open) {
      ctx.fillStyle = "#83edd7";
      ctx.fillRect(sx - 24, sy - 30, 48, 39);
      for(let i=0;i<4;i++) {
        ctx.fillStyle = i % 2 ? "#4bb0c5" : "#dbfff4";
        ctx.fillRect(sx-22+i*12,sy-28,8,30+Math.round(Math.sin(time/160+i)*5));
      }
    }
  }
  for (const pool of room.pools) {
    const sx = X(pool.pos), sy = Y(pool.pos);
    ctx.fillStyle = pool.delay > 0 ? "#ff4c422e" : "#cc362f99";
    ctx.beginPath();
    ctx.arc(sx, sy, pool.radius * UNIT, 0, 2 * Math.PI);
    ctx.fill();
    ring(ctx, sx, sy, pool.radius * UNIT, pool.delay > 0 ? red : "#ffb54a", 3);
  }
  for (const [id, gate] of Object.entries(room.map.gates)) {
    const to = room.map.doorPaths[id].mapId;
    const state = gateState(room.map.id, to, fight);
    const { lock, fresh, level, kind } = state;
    const done = fight.done(to);
    const color = lock ? "#ffaba1" : fresh ? teal : done ? "#55ee91" : amber;
    const arrow: Frame = done || fresh ? `clearArrow${gate.direction}` : `arrow${gate.direction}`;
    const reason = lock || (fresh ? "Unlocked" : "");
    const name = to === "VAULT" && lock ? lock : locations[to] + (reason ? " · " + reason : "");
    const near = Math.hypot(player.x - gate.x, player.y - gate.y) < (room.map.id === "MILL" ? 2.4 : 5.5);
    // Anchor the hardware to the opening in each of the four arch sprites.
    const shift = { Left: -3.5, Right: 3.5, Up: 0, Down: 0 }[gate.direction];
    const lift = { Up: 7.5, Right: 2.5, Down: -1.5, Left: 2.5 }[gate.direction];
    const x = X(gate) + shift * UNIT / 16, y = Y(gate) - lift * UNIT / 16;
    const bob = Math.round(4 * Math.sin(time / 190));
    const trim = kind === "river" ? riverGates[level - 1].color : kind === "skill" ? teal : amber;
    layers.push({ y: Infinity, draw() {
      if (kind !== "route") gateHardware(ctx, x, y, state, trim, fight.rivers, bob);
      if (!lock) art(ctx, arrow, X(gate), y, UNIT / 16);
      if (near) {
        const width = Math.min(ctx.canvas.width - 8, name.length * 9 + 20);
        const tx = Math.max(width / 2 + 4, Math.min(ctx.canvas.width - width / 2 - 4, x));
        const ty = Math.max(20, Math.min(ctx.canvas.height - 20, y + (gate.direction === "Down" ? 51 : -62) + bob));
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        panel(ctx, Math.round(tx - width / 2), ty - 13, width, 26);
        label(ctx, name, tx, ty, color, Math.min(14, Math.floor((width-12)/(name.length*0.62))));
      }
    }});
  }
  for (const drop of room.drops) art(ctx, "heartDrop", X(drop), Y(drop) + Math.round(4 * Math.sin(time / 150)), 3);
  for (const foe of room.foes) {
    const x = X(foe.pos), y = Y(foe.pos);
    ctx.save();
    ctx.translate(x, y);
    const swimming = foe.swimming(room.map);
    const wading = !swimming && !foe.flying && wet(room.map.tileAt(foe.pos));
    if (!swimming) {
      const crab = foe.kind === "crab";
      const width = crab ? 80 : 2 * foe.radius * UNIT;
      ctx.globalAlpha = wading ? 0.14 : 0.26;
      ctx.drawImage(atlas, ...frames.shadow, -width / 2, crab ? -13 : -2, width, crab ? 22 : 26);
      ctx.globalAlpha = 1;
    }
    if (foe.mode === "wind") {
      ctx.rotate(foe.aim);
      if (foe.kind === "brood" && !foe.shore) {
        for (let i=0; i<2; i++) {
          const a = i * Math.PI / 5;
          ring(ctx,Math.cos(a)*1.55*UNIT,Math.sin(a)*1.55*UNIT,0.36*UNIT,amber,4);
        }
      } else if (foe.shore === "snap") {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, foe.chargeLength(room.map) * UNIT, -Math.PI / 3, Math.PI / 3);
        ctx.closePath();
        ctx.fillStyle = "#a924374d";
        ctx.fill();
        ctx.strokeStyle = red;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (foe.kind === "newt" && !foe.stomp) {
        const d = Math.min(5, Math.hypot(player.x - foe.pos.x, player.y - foe.pos.y));
        for (const a of [-0.4, 0, 0.4]) ring(ctx, Math.cos(a)*d*UNIT, Math.sin(a)*d*UNIT, 0.87*UNIT, red, 3);
      } else if (foe.target) {
        ring(ctx, (foe.target.x - foe.pos.x) * Math.cos(foe.aim) * UNIT +
          (foe.target.y - foe.pos.y) * Math.sin(foe.aim) * UNIT, 0, 1.2 * UNIT, red, 4);
      } else if (foe.burstRadius) {
        ring(ctx, 0, 0, foe.burstRadius * UNIT, red, 5);
      } else {
        const length = foe.chargeLength(room.map) * UNIT;
        ctx.fillStyle = foe.kind === "moth" ? "#7125db50" : "#a924373b";
        ctx.fillRect(0, -foe.radius * UNIT, length, foe.radius * 2 * UNIT);
        ctx.fillStyle = foe.kind === "moth" ? homing : "#ff5342";
        for (let i = 0; i < length; i += 22) ctx.fillRect(i, -2, Math.min(13, length - i), 4);
      }
    }
    ctx.restore();
    layers.push({ y: foe.pos.y, draw() {
      if (foe.shore === "snap" && foe.mode === "rush") {
        const push = Math.sin(foe.timer * Math.PI / 0.15);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(foe.aim);
        ctx.beginPath();
        ctx.arc(0, 0, (foe.snapReach - 0.35 + 0.35 * push) * UNIT, -Math.PI / 3, Math.PI / 3);
        ctx.strokeStyle = ivory;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.restore();
        creature(ctx, foe, x + Math.cos(foe.aim) * push * 20, y + Math.sin(foe.aim) * push * 20, time, swimming);
      } else creature(ctx, foe, x, y, time, swimming);
      if (wading) {
        const phase = Math.floor(time / 175) % 4;
        art(ctx, ("ripple" + phase) as Frame, x, y + (foe.kind === "crab" ? 1 : 11), 3);
      }
    }});
  }
  const x = X(player), y = Y(player);
  if (fight.wave > 1.76) {
    const t = (2.2 - fight.wave) / 0.44;
    const u = X(fight.splashAt), v = Y(fight.splashAt);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ring(ctx,u,v,UNIT * 2.8 * Math.sqrt(t),ivory,8);
    ring(ctx,u,v,UNIT * 2.5 * Math.sqrt(t),teal,6);
    for (let i=0;i<24;i++) {
      const a = i * Math.PI / 12, r = (2.8 + .24*Math.sin(i*17)) * UNIT * Math.sqrt(t);
      ctx.fillStyle = i%2 ? ivory : teal;
      ctx.fillRect(u+r*Math.cos(a),v+r*Math.sin(a)-26*Math.sin(t*Math.PI),6,10);
    }
    ctx.restore();
  }
  if (fight.dash > 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(fight.dashAngle);
    ctx.fillStyle = "#fffde8cf";
    for (const side of [-1, 1]) ctx.fillRect(-88, side * 14, 68, 4);
    ctx.restore();
  }
  layers.push({ y: Infinity, draw() {
    for (const shot of room.shots) {
      const sx = X(shot.pos), sy = Y(shot.pos);
      if (shot.turns) {
        ctx.fillStyle = homing;
        for (let i = 1; i <= 3; i++) {
          const size = 10 - i * 2;
          ctx.fillRect(Math.round(sx - Math.cos(shot.angle) * i * 10) - size / 2,
            Math.round(sy - Math.sin(shot.angle) * i * 10) - size / 2, size, size);
        }
        art(ctx, "seeker", sx, sy, 3);
      } else {
        ring(ctx, sx, sy, 12, shot.friendly ? teal : ink, 4);
        if (shot.friendly) art(ctx, "feather", sx, sy, 2);
        else if (shot.element) {
          const water = shot.element === "water";
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(shot.angle);
          ctx.fillStyle = water ? "#328ce8" : "#b67349";
          ctx.fillRect(-10, -10, 20, 20);
          ctx.fillStyle = water ? "#a4ffff" : "#ffce86";
          ctx.fillRect(-6, -7, 10, 5);
          ctx.fillRect(-7, -2, 4, 4);
          ctx.fillStyle = water ? "#f3ffff" : "#ffce86";
          ctx.fillRect(-22, -4, 8, 7);
          ctx.fillRect(-30, 3, 4, 4);
          ctx.restore();
        } else art(ctx, "venom", sx, sy, 3);
      }
    }
    if (fight.swing > 0) {
      const t = 1 - fight.swing / 0.21;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(fight.slash + (t - 0.5) * fight.combo * 1.6);
      ctx.globalAlpha = 1 - t * 0.7;
      for (let i = 0; i < 32; i++) {
        const a = (i - 16) * 0.09;
        const radius = (0.94 + t * 0.48) * UNIT;
        const size = Math.ceil(Math.sin(i / 32 * Math.PI) * 12);
        ctx.fillStyle = "#ffe797";
        ctx.fillRect(Math.round(Math.cos(a) * radius), Math.round(Math.sin(a) * radius), size, size);
        ctx.fillStyle = "#fffced";
        ctx.fillRect(Math.round(Math.cos(a) * (radius - 4)), Math.round(Math.sin(a) * (radius - 4)), size, size);
      }
      ctx.restore();
    }
    if (fight.pulse > 2.8) {
      ctx.save();
      const progress = Math.min(1, Math.max(0, (3.2 - fight.pulse) / 0.4));
      ctx.globalAlpha = 1 - progress;
      ring(ctx, x, y, 3.1 * UNIT * progress, ivory, 7);
      ring(ctx, x, y, 2.8 * UNIT * progress, teal, 4);
      ctx.restore();
    }
    for (const impact of room.impacts) {
      const radius = (0.3 - impact.life) * 140;
      ctx.fillStyle = impact.red ? red : ivory;
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(Math.round(X(impact.pos) + Math.cos(i * 7) * radius),
          Math.round(Y(impact.pos) + Math.sin(i * 7) * radius), 6, 6);
      }
    }
  }});
}

function label(ctx: Context, text: string, x: number, y: number, color = ivory, size = 15) {
  ctx.font = "bold " + size + "px Menlo, monospace";
  ctx.fillStyle = ink;
  ctx.fillText(text, x + 1, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function panel(ctx: Context, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#191b2aeb";
  ctx.fillRect(x + 4, y, w - 8, h);
  ctx.fillRect(x, y + 4, w, h - 8);
}

export function drawHUD(ctx: Context, current: string, rooms: Record<string, Encounter>, fight: Combat,
                        visited: Set<string>, overview: boolean, player: Point) {
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  if (overview) {
    fieldMap(ctx, current, rooms, visited, player, fight);
    ctx.restore();
    return;
  }
  campaignHUD(ctx, fight, rooms[current], player);
  const compact = width < 720;
  const margin = compact ? 8 : 18;
  const boss = rooms[current].foes.find(f => f.kind === "boss" || f.title);
  const w = Math.max(202, fight.maxHealth * 24 + 20);
  panel(ctx, margin, margin, w, 74);
  for (let i = 0; i < fight.maxHealth; i++) {
    ctx.globalAlpha = i < fight.health ? 1 : 0.25;
    art(ctx, "life", margin + 22 + i * 24, margin + 21, 2);
  }
  ctx.globalAlpha = 1;
  if (fight.hasSkill(moveIndex.dash)) {
    label(ctx, "SHIFT  DASH", margin + 12, margin + 51, ivory, 12);
    bar(ctx, margin + 12, margin + 62, 72, 1 - fight.dodge / 0.82, teal);
  } else label(ctx, "SPACE  STRIKE", margin + 12, margin + 51, ivory, 11);
  label(ctx, fight.hasSkill(moveIndex.reflect) ? "E  REFLECT" : fight.hasSkill(moveIndex.honk) ? "E  HONK" : "E  USE", margin + 100, margin + 51, ivory, 12);
  if (fight.hasSkill(moveIndex.honk)) bar(ctx, margin + 100, margin + 62, 83, 1 - fight.pulse / 3.2, amber);
  ctx.textAlign = "center";
  if (boss) {
    const size = Math.min(350, width - 40);
    const title = (boss.title ?? "Summit Boar").toUpperCase();
    label(ctx, title + (boss.furious ? "  /  ENRAGED" : ""), width/2, height - 78, ivory, 19);
    bar(ctx, width/2 - size/2, height - 57, size, boss.hp / boss.stats.hp, red, 10);
  } else {
    const hint = [compact ? "" : "WASD Move", "SPACE Strike", fight.hasSkill(moveIndex.dash) ? "SHIFT Dash" : "",
      fight.hasSkill(moveIndex.honk) ? "E Honk" : "E Use", fight.hasSkill(moveIndex.splash) ? "F Splash" : "", "M Map"].filter(Boolean).join("    ");
    const size = Math.min(15, Math.floor((width - 38) / (hint.length * 0.61)));
    const length = Math.round(hint.length * size * 0.61) + 36;
    panel(ctx, Math.round((width - length) / 2), height - 56, length, 38);
    label(ctx, hint, width / 2, height - 36, ivory, size);
  }
  if (fight.won) {
    epilogue(ctx, fight, visited.size);
  } else if (!fight.health) {
    ctx.fillStyle = "#1d172584";
    ctx.fillRect(0, 0, width, height);
    panel(ctx, width/2 - 166, height/2 - 68, 332, 136);
    label(ctx, "Defeated", width/2, height/2 - 32, "#ffda73", 26);
    label(ctx, locations[current], width/2, height/2+5);
    label(ctx, "R   Return to the gate", width/2, height/2 + 40, "#78f1db");
  }
  ctx.restore();
}
