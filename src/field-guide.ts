import type { Combat, Encounter } from "./combat.ts";
import { wet, type Point } from "./map.ts";
import { moveIndex, skillHint, locations, gateState, riverGates, charts, regions, spillways, abilities, terrainNames } from "./world.ts";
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
  line(ctx, "the shallows can keep the foxes at bay.", 4, 68, 18);
  line(ctx, "Open all four tributaries. Then break the dam.", 4, 122, 18, gold);
  ctx.fillStyle = gold;
  ctx.fillRect(4, 181, 232, 53);
  line(ctx, saved ? "ENTER   Continue" : "ENTER   Take flight", 26, 208, 17, ink);
  if (saved) line(ctx, "N   New run", 268, 208, 17);
  ctx.restore();
}

export function objective(f: Combat) {
  if (f.won) return "Water restored";
  if (!f.hasSkill(moveIndex.skim)) return "Find " + abilities[moveIndex.skim].name + " at " + locations[abilities[moveIndex.skim].room];
  if (!f.hasSkill(moveIndex.dash)) return "Find Dash · " + locations[abilities[moveIndex.dash].room];
  if (!f.hasSkill(moveIndex.edge)) return "Find " + abilities[moveIndex.edge].name + " at " + locations[abilities[moveIndex.edge].room];
  if (!f.hasSkill(moveIndex.honk)) return "Find Honk · " + locations[abilities[moveIndex.honk].room];
  if (!f.rivers) return "Open a tributary for the crossings";
  if (!f.hasSkill(moveIndex.dive) && f.crossed >= 2) {
    if (!f.hasSkill(moveIndex.splash)) return "Swim south from " + locations.CHANNEL;
    if (!f.hasSkill(moveIndex.surge)) return "West of " + locations.LAGOON + " · Surge";
    return "Swim east through the rapids · Dive";
  }
  if (f.crossed < 4) return "Ring the crossing bells · " + f.crossed + "/4";
  if (f.rivers < 4) return "Open the tributaries · " + f.rivers + "/4";
  return "Defeat the Summit Boar";
}

// Both views use the same field coordinates. A room's floor, islands and
// narrow passages occupy the same number of tiles here as they do in play.
export function drawGrid(ctx: Context, current: string, rooms: Record<string, Encounter>, visited: Set<string>, player: Point, f: Combat, compact = false) {
  const maps = Object.keys(locations).filter(id => visited.has(id)).map(id => rooms[id].map);
  if (!maps.length) return false;
  const width = 718, height = 550;
  let west = Infinity, north = Infinity, east = -Infinity, south = -Infinity;
  const footprints = maps.map(map => {
    const { x, y } = map.origin;
    // Only actual map cells contribute. Empty padding alongside a winding
    // room can belong to a different area further along the path.
    const rows = map.tiles.map((row, index) => {
      const start = row.findIndex(t => t.terrain !== "night");
      const end = row.length;
      if (start !== -1) {
        west = Math.min(west, x+start);
        east = Math.max(east, x+end);
        north = Math.min(north, y+index);
        south = Math.max(south, y+index+1);
      }
      return { start, end, index, width: start < 0 ? 0 : end-start };
    });
    const widest = Math.max(...rows.map(row => row.width));
    const broad = rows.filter(row => row.width >= widest*0.68);
    const middle = broad[Math.floor(broad.length/2)];
    const label = { x: (middle.start+middle.end)/2, y: middle.index + 0.5, width: middle.width };
    return { map, label, done: f.done(map.id) };
  });

  // Fit single survey points in the fog. Only visited maps supply tiles,
  // labels and doors, even when a marker lies outside the explored bounds.
  const pins: Point[] = [];
  for (const source of f.charts) {
    const target = charts[source];
    if (!target || f.opened.has(target)) continue;
    const { origin, station } = rooms[target].map;
    const x = origin.x + station.x, y = origin.y + station.y;
    pins.push({ x, y });
    west = Math.min(west, x);
    north = Math.min(north, y);
    east = Math.max(east, x);
    south = Math.max(south, y);
  }
  const padding = pins.length ? 54 : 32;
  const scale = Math.min(compact ? 12 : 10, (width-padding)/(east-west), (height-padding)/(south-north));
  const left = Math.round(-181 - (west+east)*scale/2);
  const top = Math.round(21 - (north+south)*scale/2);
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0c1220";
  ctx.fillRect(-540, -254, width, height);
  ctx.fillStyle = "#262f41";
  for (let x = -522; x < 178; x += 28) {
    for (let y = -237; y < 296; y += 28) ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Round the shared tile edges rather than the widths. This keeps every
  // seam closed even when the field has to shrink to fit a phone.
  for (const { map, done } of footprints) {
    const id = map.id;
    const selected = id === current;
    const tint = palette[regions[id]];
    const X = (col: number) => Math.round(left + (map.origin.x+col)*scale);
    const Y = (row: number) => Math.round(top + (map.origin.y+row)*scale);
    const border = selected ? gold : done ? sea : tint;
    const edge = selected || compact ? 2 : 1;
    const exists = (c: number, r: number) => {
      const tile = map.tiles[r]?.[c];
      return tile && (tile.terrain !== "night" || !tile.barrier);
    };
    map.tiles.forEach((row, r) => row.forEach((tile, c) => {
      if (!exists(c,r)) return;
      const x = X(c), y = Y(r), w = X(c+1)-x, h = Y(r+1)-y;
      const water = tile.terrain === "water" || tile.terrain === "deep";
      ctx.fillStyle = water ? "#235570" : tint + (selected ? "9e" : done ? "68" : "54");
      ctx.fillRect(x, y, w, h);
      if (tile.terrain === "stone" || tile.terrain === "deep") {
        ctx.fillStyle = "#0d16297d";
        ctx.fillRect(x, y, w, h);
      }
      ctx.fillStyle = border;
      if (!exists(c,r-1)) ctx.fillRect(x, y, w, edge);
      if (!exists(c,r+1)) ctx.fillRect(x, y+h-edge, w, edge);
      if (!exists(c-1,r)) ctx.fillRect(x, y, edge, h);
      if (!exists(c+1,r)) ctx.fillRect(x+w-edge, y, edge, h);
    }));
  }

  ctx.textAlign = "center";
  for (const { map, label, done } of footprints) {
    const id = map.id;
    const x = left + map.origin.x*scale, y = top + map.origin.y*scale;
    const here = id === current;
    const space = label.width * scale;
    const callout = label.width < 10 && space < 80;
    const name = locations[id] + (spillways[id] ? " ≈" : "");
    const size = compact ? 19 : 15;
    ctx.font = "bold " + size + "px Menlo, monospace";
    const text = done && ctx.measureText(name + " ✓").width < space-24 ? name + " ✓" : name;
    const width = Math.ceil(Math.min(ctx.measureText(text).width, callout ? 100 : space-17));
    const midY = Math.round(y + label.y*scale);
    let midX = Math.round(x + label.x*scale);
    const color = here ? gold : done ? sea : white;
    if (callout) {
      // Keep captions outside small corridors so their outlines are visible.
      const endX = midX + Math.round(space/2) + 10;
      ctx.fillStyle = color;
      ctx.fillRect(midX, midY, endX-midX, 2);
      midX = endX + Math.ceil(width/2) + 4;
    }
    ctx.fillStyle = "#0b1224dc";
    ctx.fillRect(midX-Math.ceil(width/2)-3, midY-Math.floor(size/2)-2, width+6, size+4);
    ctx.fillStyle = color;
    ctx.fillText(text, midX, midY, Math.max(1, width));
    for (const [key, gate] of Object.entries(map.gates)) {
      const to = map.doorPaths[key].mapId;
      const { lock, kind, level, fresh } = gateState(id, to, f);
      const locked = !!lock;
      const color = locked ? "#fd776e" : visited.has(to) ? sea : gold;
      const gx = Math.round(x+gate.x*scale), gy = Math.round(y+gate.y*scale);
      const vertical = gate.direction === "Up" || gate.direction === "Down";
      const half = Math.max(3, Math.round(scale*0.78));
      const w = vertical ? half : Math.ceil(scale/2);
      const h = vertical ? Math.ceil(scale/2) : half;
      if (fresh) {
        ctx.fillStyle = "#a2ffbb";
        ctx.fillRect(gx-w-4,gy-h-4,2*w+8,2*h+8);
      }
      ctx.fillStyle = ink;
      ctx.fillRect(gx-w-1,gy-h-1,2*w+2,2*h+2);
      ctx.fillStyle = color;
      ctx.fillRect(gx-w,gy-h,2*w,2*h);
      if (locked) {
        const radius = compact ? 11 : 9;
        ctx.fillStyle = ink;
        ctx.fillRect(gx-radius,gy-radius,2*radius,2*radius);
        ctx.fillStyle = kind === "river" ? riverGates[level-1].color : "#ff827b";
        if (kind === "river") {
          ctx.font = "bold " + (2*radius-2) + "px Menlo, monospace";
          ctx.fillText(String(level), gx, gy+1);
        } else {
          ctx.fillRect(gx-5,gy-1,10,7);
          ctx.strokeStyle = "#ff827b";
          ctx.lineWidth = 2;
          ctx.strokeRect(gx-3,gy-6,6,6);
        }
      }
    }
  }

  for (const pin of pins) {
    const x = Math.round(left + pin.x * scale), y = Math.round(top + pin.y * scale);
    const size = compact ? 2.5 : 2;
    const [u, v, w, h] = frames.riverPearl;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(x, y, 10 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sea;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(atlas, u, v, w, h, x-w*size/2, y-h*size/2, w*size, h*size);
  }
  const room = rooms[current].map;
  const origin = room.origin;
  const pin = (p: Point, color: string) => {
    const x = Math.round(left + (origin.x+p.x)*scale), y = Math.round(top + (origin.y+p.y)*scale);
    ctx.fillStyle = ink;
    ctx.fillRect(x-6,y-6,12,12);
    ctx.fillStyle = color;
    ctx.fillRect(x-4,y-4,8,8);
  };
  const keyPos = f.keys.get(current);
  if (keyPos) pin(keyPos, "#fbf891");
  const chart = f.pendingChart(room);
  if (chart) pin(chart, gold);
  const x = Math.round(left + (origin.x+player.x)*scale);
  const y = Math.round(top + (origin.y+player.y)*scale);
  ctx.fillStyle = ink;
  ctx.fillRect(x-7,y-7,14,14);
  ctx.fillStyle = white;
  ctx.fillRect(x-5,y-5,10,10);
  ctx.restore();
  return pins.length > 0;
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
  line(ctx, locations[current], -535, -309, 26, gold);
  line(ctx, visited.size + " / " + Object.keys(locations).length + " visited", -142, -309, 16, muted);
  line(ctx, "M / ESC   Return", 366, -309, 16, muted);
  ctx.fillStyle = "#56627c";
  ctx.fillRect(-535,-278,1070,2);
  if (drawGrid(ctx, current, rooms, visited, player, f)) {
    line(ctx, "Blue drop · tributary", 148, -309, 15, sea);
  }
  ctx.textAlign = "left";
  const left = 198;
  line(ctx, "THE RIVER", left, -241, 19, gold);
  line(ctx, "The nests lie on exposed mud.",left,-207,16);
  line(ctx, "Restore the flow before hatching.",left,-182,15);
  line(ctx, "1   Open tributaries to lift seals",left,-139,16,white);
  line(ctx, "2   Ring all four crossing bells",left,-109,16,white);
  line(ctx, "3   Defeat the Summit Boar",left,-79,16,white);
  const found = Object.keys(spillways).filter(id => visited.has(id));
  line(ctx, "TRIBUTARIES    /    " + f.rivers + " OF 4 OPEN", left, -43, 16, gold);
  found.forEach((id, index) => {
    const open = f.opened.has(id);
    line(ctx, (open ? "✓ " : "≈ ") + locations[id], left + (index%2)*168, -15 + Math.floor(index/2)*26, 15, open ? sea : white);
  });
  if (!found.length) line(ctx, "Follow the river upstream.", left, -12, 15, muted);
  line(ctx, "BELLS  "+f.crossed+"/4    ABILITIES  "+abilities.filter((_,i)=>f.hasSkill(i)).length+"/"+abilities.length, left, 56, 17, gold);
  abilities.forEach((a,i)=>{
    const acquired = f.hasSkill(i);
    line(ctx,(acquired ? "✓ " : "◇ ")+a.name+" · "+(acquired ? a.summary : skillHint(f,i)),left,78+i*20,14,acquired?sea:muted);
  });
  if (visited.has("MILL")) line(ctx, f.millOpen ? "Mill bridge down" : "Mill · Dash through rope", left, 264, 13, muted);
  line(ctx, "Gold: new   •   Green: unlocked   •   Red: locked   •   1–4: tributaries needed", -535, 319, 15, muted);
  line(ctx, "N   Title screen", 376, 319, 15, muted);
  ctx.restore();
}

export function notice(fight: Combat, room: Encounter, player: Point) {
  const tile = room.map.tileAt(player);
  if (fight.toast <= 0) {
    if (tile.current && Math.abs(tile.current.x) > 3)
      return fight.hasSkill(moveIndex.surge) ? "Surge · swimming upstream" : "Strong current · find Surge at " + locations.SPRING;
    if (!fight.hasSkill(moveIndex.dive) && [[1,0],[-1,0],[0,1],[0,-1]].some(([x,y]) =>
      room.map.tileAt({ x: player.x + x, y: player.y + y }).terrain === "deep"))
      return "Deep water · find Dive at " + locations.SHELF;
    if (tile.terrain === "deep") return "Deep water · Dive";
  }
  if (!fight.hasSkill(moveIndex.honk) && fight.toast <= 0 && room.map.chest && fight.nearChest(room.map,player)) return "";
  const surface = tile.current ? (tile.current.x > 0 ? "Current · east" : "Current · west") : tile.surface ? terrainNames[tile.surface] : "";
  return fight.toast > 0 && !fight.chestMessage ? fight.message : surface;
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
    line(ctx,"Tributaries  " + fight.rivers + "/4     Crossings  " + fight.crossed + "/4",x+16,margin+68,13,sea);
  }
  if (fight.hasSkill(moveIndex.splash)) {
    const y = fight.hasSkill(moveIndex.volley) ? 134 : 94;
    panel(ctx,18,y,202,35);
    const water = wet(room.map.tileAt(player));
    line(ctx, water ? "F   Splash" : "F   Splash · water",29,y+18,14,water && fight.wave <= 0 ? sea : muted);
    ctx.fillStyle = sea;
    ctx.fillRect(30,y+27,Math.round(178*Math.min(1,1-fight.wave/2.2)),3);
  }
  if (fight.hasSkill(moveIndex.volley)) {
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
  ctx.drawImage(atlas,...frames.nest,x-56,y-133,112,84);
  line(ctx,"The dam gives way",x,y-14,27,gold);
  line(ctx,"Four tributaries carry snowmelt through the broken wall.",x,y+29,16);
  line(ctx,"By dawn, the first brood is afloat at Goose Pond.",x,y+56,16);
  line(ctx,fight.kills+" defeated    "+count+"/"+Object.keys(locations).length+" visited    "+fight.rivers+"/4 tributaries",x,y+95,15,muted);
  line(ctx,"R   Begin again",x,y+134,16,sea);
  ctx.restore();
}
