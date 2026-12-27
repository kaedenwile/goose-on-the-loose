import { fieldMap, campaignHUD, epilogue } from "./field-guide.ts";
import { locations, required, spillways } from "./world.ts";
import { Combat, Encounter, type Enemy } from "./combat.ts";
import { UNIT } from "./const.ts";
import { type Point } from "./map.ts";
import { frames } from "./park.ts";
import { atlas, type Layer } from "./scenery.ts";

type Context = CanvasRenderingContext2D;
type Frame = keyof typeof frames;
const ink = "#242337", ivory = "#fff3d5", amber = "#ffd669", red = "#ff554b", teal = "#6cebe0";
const homing = "#a353ff";
const sprites = { fox: "vixen", adder: "snake", boar: "hog", boss: "tusk", wolf: "wolf", mink: "mink", crab: "crab", tortoise: "tortoise", heron: "heron", hawk: "hawk", moth: "moth", newt: "newt" };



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

function creature(ctx: Context, foe: Enemy, x: number, y: number, time: number) {
  const boss = foe.kind === "boss";
  const scale = boss ? 6 : ["adder", "moth", "hawk", "crab", "tortoise"].includes(foe.kind) ? 4 : 3;
  const wind = foe.mode === "wind";
  const rush = foe.mode === "rush";
  const walk = foe.mode === "seek" || rush;
  const phase = Math.floor(walk && !foe.flying ? foe.stride * 4 : time / 220) % 4;
  const coat = ["", "", "grey", "iron"][foe.rank];
  const frame = (coat + sprites[foe.kind] + phase) as Frame;
  const height = frames[frame][3] * scale;
  if (foe.rank > 1 || boss) {
    ctx.fillStyle = foe.rank === 3 || boss ? "#f56e42" : "#dbeafa";
    for (let i=0; i<foe.rank; i++) ctx.fillRect(x - foe.rank * 5 + i * 10, y - height - 5, 7, 5);
  }
  ctx.save();
  ctx.translate(x, y);
  if (Math.cos(foe.aim) < 0) ctx.scale(-1, 1);
  const lift = rush ? Math.abs(Math.sin(foe.stride * 4)) * 9 : 0;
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
  const center = 18 - height / 2 - lift;
  art(ctx, frame, 0, center, scale);
  if (boss) art(ctx, (`ridge${foe.phase}${phase}` as Frame), 0, center - scale, scale);
  ctx.restore();
  if (wind) {
    const top = y - height - 7;
    ctx.fillStyle = foe.kind === "moth" ? homing : red;
    ctx.fillRect(x - 4, top - 16, 8, 12);
    ctx.fillRect(x - 4, top, 8, 6);
  }
  if (!boss && (foe.hp < foe.stats.hp || wind)) bar(ctx, x - 21, y - height + 8, 42, foe.hp / foe.stats.hp, red, 4);
}

export function drawBattle(ctx: Context, room: Encounter, fight: Combat, offset: Point, player: Point, layers: Layer[], time: number) {
  const X = (p: Point) => Math.round(offset.x + p.x * UNIT);
  const Y = (p: Point) => Math.round(offset.y + p.y * UNIT);
  if (spillways[room.map.id]) {
    const pos = room.map.station;
    const open = fight.victories.has(room.map.id);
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
    const x = X(gate), y = Y(gate) - 66 + Math.round(4 * Math.sin(time / 190));
    const to = room.map.doorPaths[id].mapId;
    const threshold = required(to);
    const locked = threshold > fight.cleared;
    const name = locations[to] + (locked ? "  /  " + threshold + " clears" : "");
    const near = Math.hypot(player.x - gate.x, player.y - gate.y) < 5.5;
    layers.push({ y: Infinity, draw() {
      if (near) {
        const width = name.length * 9 + 20;
        const tx = Math.max(width / 2 + 4, Math.min(ctx.canvas.width - width / 2 - 4, x));
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        panel(ctx, Math.round(tx - width / 2), y - 29, width, 26);
        label(ctx, name, tx, y - 15, amber, 14);
      }
      ctx.fillStyle = ink;
      ctx.fillRect(x - 8, y, 16, 16);
      ctx.fillStyle = locked ? red : amber;
      ctx.fillRect(x - 5, y + 3, 10, 10);
    }});
  }
  for (const drop of room.drops) art(ctx, "heartDrop", X(drop), Y(drop) + Math.round(4 * Math.sin(time / 150)), 3);
  for (const foe of room.foes) {
    const x = X(foe.pos), y = Y(foe.pos);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.26;
    ctx.drawImage(atlas, ...frames.shadow, -foe.radius * UNIT, -2, 2 * foe.radius * UNIT, 26);
    ctx.globalAlpha = 1;
    if (foe.mode === "wind") {
      ctx.rotate(foe.aim);
      if (foe.kind === "newt") {
        const d = Math.min(5, Math.hypot(player.x - foe.pos.x, player.y - foe.pos.y));
        for (const a of [-0.4, 0, 0.4]) ring(ctx, Math.cos(a)*d*UNIT, Math.sin(a)*d*UNIT, 0.87*UNIT, red, 3);
      } else if (foe.target) {
        ring(ctx, (foe.target.x - foe.pos.x) * Math.cos(foe.aim) * UNIT +
          (foe.target.y - foe.pos.y) * Math.sin(foe.aim) * UNIT, 0, 1.2 * UNIT, red, 4);
      } else if (foe.burstRadius) {
        ring(ctx, 0, 0, foe.burstRadius * UNIT, red, 5);
      } else {
        const length = (foe.stats.reach || 7) * UNIT;
        ctx.fillStyle = foe.kind === "moth" ? "#7125db50" : "#a924373b";
        ctx.fillRect(0, -foe.radius * UNIT, length, foe.radius * 2 * UNIT);
        ctx.fillStyle = foe.kind === "moth" ? homing : "#ff5342";
        for (let i = 0; i < length; i += 22) ctx.fillRect(i, -2, 13, 4);
      }
    }
    ctx.restore();
    layers.push({ y: foe.pos.y, draw: () => creature(ctx, foe, x, y, time) });
  }
  const x = X(player), y = Y(player);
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
        else art(ctx, "venom", sx, sy, 3);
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
  const boss = rooms[current].foes.find(f => f.kind === "boss");
  const w = Math.max(202, fight.maxHealth * 24 + 20);
  panel(ctx, margin, margin, w, 74);
  for (let i = 0; i < fight.maxHealth; i++) {
    ctx.globalAlpha = i < fight.health ? 1 : 0.25;
    art(ctx, "life", margin + 22 + i * 24, margin + 21, 2);
  }
  ctx.globalAlpha = 1;
  label(ctx, "SHIFT  DASH", margin + 12, margin + 51, ivory, 12);
  bar(ctx, margin + 12, margin + 62, 72, 1 - fight.dodge / 0.82, teal);
  label(ctx, "E  HONK", margin + 100, margin + 51, ivory, 12);
  bar(ctx, margin + 100, margin + 62, 83, 1 - fight.pulse / 3.2, amber);
  ctx.textAlign = "right";
  ctx.textAlign = "center";
  if (boss) {
    const size = Math.min(350, width - 40);
    label(ctx, boss.furious ? "SUMMIT BOAR  /  ENRAGED" : "SUMMIT BOAR", width/2, height - 78, ivory, 19);
    bar(ctx, width/2 - size/2, height - 57, size, boss.hp / boss.stats.hp, red, 10);
  } else {
    const hint = compact ? "SPACE Strike   SHIFT Dash   E Honk   M Map" : "WASD  Move     SPACE  Strike     SHIFT  Dash     E  Honk     M  Map";
    const size = Math.min(15, Math.floor((width - 38) / (hint.length * 0.61)));
    const length = Math.round(hint.length * size * 0.61) + 36;
    panel(ctx, Math.round((width - length) / 2), height - 56, length, 38);
    label(ctx, hint, width / 2, height - 36, ivory, size);
  }
  if (fight.reward > 0 && !fight.won && fight.toast <= 0) {
    label(ctx, fight.cleared % 3 === 0 ? "Area clear   +1 max heart" : "Area clear", width / 2, height / 2 - 106, amber, 19);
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
