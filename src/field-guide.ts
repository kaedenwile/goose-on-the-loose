import type { Combat, Encounter } from "./combat.ts";
import type { Point } from "./map.ts";
import { locations, required, regions, spillways, abilities, terrainNames } from "./world.ts";
import { frames } from "./park.ts";
import { atlas } from "./scenery.ts";

type Context = CanvasRenderingContext2D;
const white = "#fff1ce", muted = "#bac3cf", ink = "#171c30", gold = "#ffcf72", sea = "#77e4db";
const palette: Record<string, string> = {
  pond:"#91bf66", fen:"#739779", ash:"#895e69", coast:"#edc785",
  snow:"#cee2f5", keep:"#9795b7", vale:"#d5924a",
};

function line(ctx: Context, text: string, x: number, y: number, size: number, color = white) {
  ctx.font = "bold " + size + "px Menlo, monospace";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function panel(ctx: Context, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#161a2afa";
  ctx.fillRect(x + 4, y, w - 8, h);
  ctx.fillRect(x, y + 4, w, h - 8);
}

export function opening(ctx: Context, saved: boolean, touch = false) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.save();
  const scale = Math.max(w / 416, h / 234);
  if (touch && h > w) {
    // Keep the dam, mountain and goose in view above the portrait title.
    const zoom = Math.max(w / 270, h * .54 / 234);
    ctx.fillStyle = "#131729";
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(atlas, ...frames.headwaters, Math.min(0, Math.round(w/2 - 284*zoom)), 0,
      Math.ceil(416*zoom), Math.ceil(234*zoom));
    ctx.restore();
    return;
  }
  const x = Math.round(w - 416 * scale), y = Math.round((h - scale * 234) / 2);
  ctx.drawImage(atlas, ...frames.headwaters, x, y, Math.ceil(scale * 416), Math.ceil(scale * 234));
  const shade = ctx.createLinearGradient(0, 0, w * 0.69, 0);
  shade.addColorStop(0, "#111426f9");
  shade.addColorStop(0.58, "#191a30da");
  shade.addColorStop(1, "#191a3000");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  if (touch) { ctx.restore(); return; }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const unit = Math.min(w / 1250, h / 730);
  ctx.translate(Math.round(w * .078), Math.round(h * .48));
  ctx.scale(unit, unit);
  line(ctx, "G O O S E    O N    T H E    L O O S E", 2, -174, 16, gold);
  ctx.font = 'bold 83px Georgia, serif';
  ctx.fillStyle = "#150f2477";
  ctx.fillText("Low Water", 1, -94);
  ctx.fillStyle = white;
  ctx.fillText("Low Water", 0, -98);
  ctx.fillStyle = gold;
  ctx.fillRect(4, -36, 48, 4);
  line(ctx, "The Summit Boar has dammed the headwaters.", 4, 8, 18);
  line(ctx, "The pond is drying. When the eggs hatch,", 4, 38, 18);
  line(ctx, "only deep water can keep the foxes at bay.", 4, 68, 18);
  line(ctx, "Break the dam or open all four spillways.", 4, 122, 18, gold);
  ctx.fillStyle = gold;
  ctx.fillRect(4, 181, 232, 53);
  line(ctx, saved ? "ENTER   Continue" : "ENTER   Take flight", 26, 208, 17, ink);
  if (saved) line(ctx, "N   New run", 268, 208, 17);
  ctx.restore();
}

export function objective(f: Combat) {
  if (f.won) return "Water restored";
  if (f.cleared < 2) return "Clear " + (2 - f.cleared) + " more to open the midlands";
  if (f.cleared < 4) return "Clear " + (4 - f.cleared) + " more for the upper valley";
  if (f.cleared < 6) return "Clear " + (6 - f.cleared) + " more for the summit";
  return "Summit Boar or 4 spillways";
}

export function drawGrid(ctx: Context, current: string, rooms: Record<string, Encounter>, visited: Set<string>, player: Point, f: Combat, compact = false) {
  const ids = Object.keys(locations);
  const cell = (id: string) => {
    const i = ids.indexOf(id);
    return { x: (i%4)*179 - 450, y: Math.floor(i/4)*113 - 205 };
  };
  for (const id of ids) {
    const { x, y } = cell(id);
    const room = rooms[id];
    const locked = required(id) > f.cleared;
    const clear = f.victories.has(id);
    const here = id === current;
    for (const link of Object.values(room.map.doorPaths)) {
      const next = cell(link.mapId);
      if (Math.abs(next.x-x) + Math.abs(next.y-y) > 180) continue;
      ctx.fillStyle = required(link.mapId) > f.cleared || locked ? "#555369" : "#e3bf79";
      if (next.x === x) ctx.fillRect(x - 2, Math.min(next.y, y) + 50, 4, 14);
      else ctx.fillRect(Math.min(next.x, x) + 83, y - 2, 13, 4);
    }
    ctx.fillStyle = here ? gold : clear ? sea : visited.has(id) ? "#87977e" : "#454e62";
    ctx.fillRect(x-83,y-49,166,99);
    ctx.fillStyle = ink;
    ctx.fillRect(x-80,y-46,160,93);
    const rows = room.map.tiles;
    const cols = Math.max(...rows.map(row => row.length));
    const z = Math.min(148/cols,58/rows.length);
    const left = x-cols*z/2, top = y-42;
    ctx.globalAlpha = locked ? .26 : 1;
    rows.forEach((row, r) => row.forEach((tile, c) => {
      if (tile.terrain === "night") return;
      ctx.fillStyle = tile.barrier ? "#48475d" : tile.terrain === "water" ? "#489fac" : palette[regions[id]];
      ctx.fillRect(left+c*z, top+r*z, z+0.25, z+0.25);
    }));
    ctx.globalAlpha = 1;
    for (const [key, pos] of Object.entries(room.map.gates)) {
      ctx.fillStyle = required(room.map.doorPaths[key].mapId) > f.cleared ? "#ed706c" : gold;
      ctx.fillRect(left+pos.x*z-3, top+pos.y*z-3, 6, 6);
    }
    if (here) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(left+player.x*z-5,top+player.y*z-5,10,10);
    }
    ctx.textAlign = "center";
    if (locked) line(ctx, required(id) + " clears", x, y-10, compact ? 20 : 15);
    const marker = clear ? " ✓" : spillways[id] ? " ≈" : "";
    const name = locations[id] + marker;
    const size = compact ? Math.min(21, Math.floor(253 / name.length)) : 16;
    line(ctx, name, x, y+32, size, here ? gold : clear ? sea : locked ? muted : white);
  }
}

export function fieldMap(ctx: Context, current: string, rooms: Record<string, Encounter>, visited: Set<string>, player: Point, f: Combat) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = "#131729ee";
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(1.32, (width-26)/1110, (height-24)/696);
  ctx.save();
  ctx.translate(Math.floor(width/2), Math.floor(height/2));
  ctx.scale(scale, scale);
  ctx.textAlign = "left";
  line(ctx, "HEADWATERS", -535, -309, 27, gold);
  line(ctx, "M / ESC   Return", 366, -309, 16, muted);
  ctx.fillStyle = "#56627c";
  ctx.fillRect(-535,-278,1070,2);
  drawGrid(ctx, current, rooms, visited, player, f);
  ctx.textAlign = "left";
  const left = 198;
  line(ctx, "THE RIVER", left, -241, 19, gold);
  line(ctx, "The nests lie on exposed mud.",left,-207,16);
  line(ctx, "Restore the flow before hatching.",left,-182,15);
  line(ctx, "1   Break the dam at the Summit",left,-139,16,white);
  line(ctx, "2   Or clear four spillway battles",left,-107,16,white);
  Object.keys(spillways).forEach((id,index) => {
    const open = f.victories.has(id);
    line(ctx,(open ? "≈   " : "·   ")+locations[id]+(open ? "   /   open" : ""),left+10,-72+index*25,15,open?sea:muted);
  });
  line(ctx, "ABILITIES    /    "+ f.cleared + " AREAS CLEARED",left,56,17,gold);
  abilities.forEach((a,i)=>{
    const acquired = a.at <= f.cleared;
    line(ctx,(acquired ? "✓ " : a.at+" ")+a.name+" · "+a.summary,left,91+i*32,16,acquired?sea:muted);
  });
  line(ctx, "Violet shots track you.", left,208,15,"#c4a2ff");
  line(ctx, "E reflects shots and breaks guard.",left,235,15);
  line(ctx, "Shift crosses embers and dodges.",left,262,15);
  line(ctx, "Gold exits open   •   Red exits closed   •   White marks your position", -535, 319, 15, muted);
  line(ctx, "N   Title screen", 376, 319, 15, muted);
  ctx.restore();
}

export function notice(fight: Combat, room: Encounter, player: Point) {
  const id = room.map.id;
  const tile = room.map.tileAt(player);
  const surface = tile.surface ? terrainNames[tile.surface] : "";
  const live = room.foes.length;
  return fight.toast > 0 ? fight.message : spillways[id] && live ?
    spillways[id]+" · defeat "+live+" to reopen the channel" : surface;
}

export function campaignHUD(ctx: Context, fight: Combat, room: Encounter, player: Point) {
  const { width, height } = ctx.canvas;
  const id = room.map.id;
  const compact = width < 760;
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const margin = 18;
  const w = 314;
  const x = width - w - margin;
  if (!compact) {
    panel(ctx,x,margin,w,84);
    line(ctx,locations[id],x+16,margin+22,20,gold);
    line(ctx,objective(fight),x+16,margin+49,14);
    line(ctx,"Spillways  " + fight.rivers + "/4     Cleared  " + fight.cleared,x+16,margin+68,13,sea);
  }
  if (fight.cleared >= 6) {
    panel(ctx,18,94,202,35);
    line(ctx, "Q   Feather volley",29,112,14,fight.quills > 0 ? muted : sea);
    ctx.fillStyle = sea;
    ctx.fillRect(30,121,Math.round(178 * Math.min(1,1-fight.quills/2.4)),3);
  }
  ctx.textAlign = "center";
  const note = notice(fight, room, player);
  if (note && !fight.won && fight.health) {
    const size = Math.min(15, Math.floor((width - 68)/(note.length * .62)));
    const length = Math.round(note.length * size * .62 + 36);
    panel(ctx,Math.round((width-length)/2),height-114,length,35);
    line(ctx,note,width/2,height-96,size,gold);
  }
  const boss = room.foes.find(e=>e.kind==="boss");
  if (boss && !note) {
    const lines = ["I   THE DAM", "II   DOUBLE CHARGE", "III   FLOOD SURGE"];
    line(ctx,lines[boss.phase-1],width/2,height-111,16,gold);
  }
  ctx.restore();
}

export function epilogue(ctx: Context, fight: Combat, count: number) {
  const {width,height} = ctx.canvas;
  ctx.save();
  ctx.fillStyle = "#131729aa";
  ctx.fillRect(0,0,width,height);
  const x=width/2, y=height/2;
  ctx.textAlign = "center";
  panel(ctx,x-342,y-168,684,336);
  const river = fight.outcome === "river";
  ctx.drawImage(atlas,...frames.nest,x-56,y-133,112,84);
  line(ctx,river ? "The channels run again" : "The dam gives way",x,y-14,27,gold);
  line(ctx,river ? "Four tributaries carry snowmelt past the boar’s wall." :
    "The last tusk breaks against the stone. Water pours through.",x,y+29,16);
  line(ctx,"By dawn, the first brood is afloat at Goose Pond.",x,y+56,16);
  line(ctx,fight.kills+" defeated    "+count+"/20 visited    "+fight.rivers+"/4 spillways",x,y+95,15,muted);
  line(ctx,"R   Begin again",x,y+134,16,sea);
  ctx.restore();
}
