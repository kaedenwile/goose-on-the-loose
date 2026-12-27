import type { Combat } from "./combat.ts";
import { UNIT } from "./const.ts";
import type { GameMap, Point } from "./map.ts";

// Coordinates are deck centers, in tiles. The same moving parts drive the
// sprite and the collision check. Frost Ferry carries swimmers downstream.
type Trap = { x: number; y: number; phase: number };
const stages: Record<string, { hint: string; switches: Point[]; traps: Trap[]; timber: string }> = {
  FERRY: {
    switches: [{x:6.5,y:13.5},{x:14.5,y:7}],
    hint: "Dash the gaps · let the ice weights swing past",
    timber: "#6495ae",
    traps: [{x:3,y:14,phase:0}, {x:12.5,y:10,phase:1}, {x:19,y:6,phase:2}],
  },
  PRESS: {
    switches: [{x:15.5,y:14.5},{x:7.5,y:6.5}],
    hint: "Wait for the stamps to lift · dash the broken boards",
    timber: "#a56746",
    traps: [{x:6,y:18,phase:0}, {x:16,y:10,phase:0.8}, {x:7,y:10,phase:1.6}],
  },
  WEIR: {
    switches: [{x:16.5,y:13.5},{x:8.5,y:6.5}],
    hint: "Cross behind the vanes · dash from the brass edges",
    timber: "#528c7a",
    traps: [{x:6,y:12,phase:0}, {x:16,y:8,phase:1}, {x:18,y:4,phase:2}],
  },
  KILN: {
    switches: [{x:12.5,y:14.5},{x:8.5,y:6.5}],
    hint: "Vents glow before they fire · cross on dark iron",
    timber: "#a9513b",
    traps: [{x:18,y:16,phase:0}, {x:6,y:10,phase:1}, {x:15,y:10,phase:0.3}, {x:3,y:2,phase:0.7}],
  },
};

type Part = { x: number; y: number; width: number; height: number; danger: boolean; warning?: boolean };

export class Crossing {
  private clock = 0;
  private powered = 0;
  private readonly stage;
  private readonly lane;
  private readonly start;
  private readonly bell;
  private flash = 0;

  get initialAim() {
    return this.map.id === "PRESS" || this.map.id === "KILN" ? 0 : Math.PI;
  }

  camera(player: Point, width: number, height: number) {
    const follow = (pos: number, span: number, size: number) => {
      // Leave space around the gates for the controls and the room name.
      const margin = Math.min(3, span / 5);
      if (span >= size + 2 * margin) return size / 2;
      return Math.max(span/2 - margin, Math.min(size - span/2 + margin, pos));
    };
    return { x: follow(player.x, width, this.map.tiles[0].length), y: follow(player.y, height, this.map.tiles.length) };
  }

  constructor(private map: GameMap, public open: boolean) {
    this.stage = stages[map.id];
    this.lane = map.gates["1"].x - 0.5;
    this.start = { x: this.lane + 0.5, y: 18.5 };
    this.bell = { x: this.lane + 1.5, y: 2 };
    if (open) this.lower();
  }

  private lower() {
    const deck = this.map.tiles[18][this.lane];
    for (let y = 2; y <= 17; y++) this.map.tiles[y].fill(deck, this.lane, this.lane + 2);
    this.open = true;
  }

  // A ring of heavy paddles, a swinging counterweight, a falling die or
  // a bank of furnace vents. The hot portion is always striped vermilion.
  private parts(trap: Trap): Part[] {
    const { x, y, phase } = trap;
    const t = this.clock + phase;
    switch (this.map.id) {
      case "FERRY": {
        const swing = 2.5 * Math.sin(t * 2);
        return [{ x: y === 10 ? x : x + swing, y: y === 10 ? y + swing : y,
          width: 1.1, height: 0.9, danger: true }];
      }
      case "PRESS": {
        const cycle = t % 2.7;
        const height = Math.min(1, Math.max(0, (cycle - 1.1) * 5, (0.22 - cycle) * 5));
        return [{ x, y: y - 1.2 + height * 1.15, width: 1.4, height: 0.4 + height * 1.9, danger: true }];
      }
      case "WEIR":
        return Array.from({length: 2}, (_, i) => {
          const a = t * 0.78 + i * Math.PI;
          return { x: x + 2.25 * Math.cos(a), y: y + 2.25 * Math.sin(a), width: 0.92, height: 0.92, danger: true };
        });
      default: {
        const cycle = t % 2.6;
        return [{ x, y, width: 1, height: 2, danger: cycle > 1.35, warning: cycle > 0.86 }];
      }
    }
  }

  step(dt: number, player: Point, fight: Combat, honk: boolean) {
    this.clock += dt;
    this.flash -= dt;
    if (this.open) return;
    const water = this.map.tileAt(player).terrain === "water";
    // The swinging weights pass over swimmers below deck height.
    if (water && this.map.id === "FERRY" && fight.dash <= 0) return;
    const fell = water && fight.dash <= 0;
    const hit = this.stage.traps.some(trap => this.parts(trap).some(part =>
      part.danger && Math.abs(player.x - part.x) < part.width / 2 + 0.16 &&
      Math.abs(player.y - part.y) < part.height / 2 + 0.12));
    if (hit && this.map.id === "KILN" && !water) {
      // A flame burns on the deck. Stay put so the player can retreat.
      fight.burn();
      return;
    }
    if (fell || hit) {
      Object.assign(player, this.start);
      this.powered = 0;
      fight.enter();
      fight.aim = this.initialAim;
      this.flash = 0.4;
      fight.announce(fell ? "Missed the deck · dash from the lip" : "Hit · wait for an opening", 1.4);
      return;
    }
    const nearBell = Math.hypot(player.x-this.bell.x, player.y-this.bell.y) <= 1.6;
    const next = this.stage.switches[this.powered];
    if (next) {
      const near = Math.hypot(player.x-next.x,player.y-next.y) <= 1.05;
      if (near && honk) {
        this.powered++;
        fight.announce(this.powered === 2 ? "Both seals lit · ring the north bell" : "First seal lit · find the second", 2.3);
      } else if (near) fight.announce("E · Ring seal " + (this.powered + 1) + " of 2", 0.4);
      else if (nearBell || fight.toast <= 0) {
        const dx = next.x - player.x, dy = next.y - player.y;
        const dir = Math.abs(dx) > Math.abs(dy) ? dx < 0 ? "west" : "east" : dy < 0 ? "north" : "south";
        fight.announce("Seal " + (this.powered+1) + "/2 · " + dir + " · " + this.stage.hint, 0.35);
      }
      return;
    }
    if (nearBell) {
      if (!honk) {
        fight.announce("E · Ring the bell", 0.35);
        return;
      }
      this.lower();
      fight.bridges.add(this.map.id);
      fight.revision++;
      fight.announce(fight.crossed === 4 && fight.rivers === 4 ?
        "All four bells rung · Summit unlocked!" : "Bridge down · " + fight.crossed + "/4 crossings", 3);
    } else if (fight.toast <= 0) fight.announce("Both seals lit · ring the north bell", 0.45);
  }

  draw(ctx: CanvasRenderingContext2D, offset: Point) {
    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(UNIT / 16, UNIT / 16);
    const dark = "#191d34", light = "#ffeabc", gold = "#ffbd4d", steel = "#52647c";
    function box(x:number, y:number, w:number, h:number, color:string) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
    }
    function bolt(x: number, y: number) {
      box(x-2,y-2,4,4,dark);
      box(x-1,y-1,2,2,light);
    }
    const rows = this.map.tiles;
    // Rapids move under the platforms. Short glints break up the large
    // sheet of water without hiding either end of a jump.
    const speed = this.map.id === "FERRY" ? 92 : 14;
    for (let i = 0; i < 130; i++) {
      const x = 18 + (i * 83) % ((rows[0].length-2)*16-6);
      const y = 18 + (i*43 + this.clock*(speed+i%9)) % 282;
      if (rows[Math.floor(y/16)][Math.floor(x/16)].terrain !== "water") continue;
      box(x,y,2,6,"#24589955");
      box(x,y+4,2,3,"#aefff3aa");
      box(x+2,y+6,1,1,"#fff1d5");
    }
    for (let y = 1; y < rows.length-1; y++) {
      for (let x = 1; x < rows[y].length-1; x++) {
        if (!rows[y][x].surface) continue;
        const u = x*16, v = y*16;
        const raised = this.open && x >= this.lane && x <= this.lane+1;
        box(u,v,16,16,dark);
        for (let dy=0; dy<16; dy+=8) {
          box(u,v+dy,15,7,raised ? "#46857c" : this.stage.timber);
          box(u,v+dy,15,1,"#fff1c589");
          box(u+2+(y*3+x+dy)%5,v+dy+4,6,1,"#1f183e59");
        }
        for (const sign of [-1,1]) {
          for (const horizontal of [true,false]) {
            const neighbor = horizontal ? rows[y][x+sign] : rows[y+sign][x];
            if (neighbor.terrain !== "water") continue;
            const edge = sign < 0 ? 0 : 13;
            const across = horizontal ? rows[y][x+sign*2] : rows[y+sign*2][x];
            const color = across?.surface ? gold : steel;
            box(u+(horizontal?edge:0),v+(horizontal?0:edge),horizontal?3:16,horizontal?16:3,dark);
            box(u+(horizontal?edge+1:0),v+(horizontal?0:edge+1),horizontal?1:16,horizontal?16:1,color);
          }
        }
      }
    }
    if (!this.open) this.stage.switches.forEach((pad, i) => {
      const x = Math.round(pad.x*16), y = Math.round(pad.y*16);
      const active = i === this.powered;
      const color = i < this.powered ? "#74ffe0" : active ? gold : steel;
      box(x-10,y-8,20,16,dark);
      box(x-9,y-7,18,14,color);
      box(x-8,y-6,16,12,dark);
      for (let j=0; j<=i; j++) box(x-1-i*2+j*4,y-4,2,8,color);
      if (active) {
        const lift = Math.round(Math.sin(this.clock*4)*2);
        for(const side of [-1,1]) {
          box(x+side*12-1,y-2+lift,3,1,light);
          box(x+side*12,y-3+lift,1,3,light);
        }
      }
    });
    for (const trap of this.stage.traps) {
      const u = trap.x * 16, v = trap.y * 16;
      for (const part of this.parts(trap)) {
        const x = Math.round(part.x*16), y = Math.round(part.y*16);
        const w = Math.round(part.width*16), h = Math.round(part.height*16);
        if (this.map.id === "WEIR" || this.map.id === "FERRY") {
          const steps = Math.ceil(Math.hypot(x-u,y-v)/3);
          for (let i=0; i<steps; i++) {
            const px = u+(x-u)*i/steps, py = v+(y-v)*i/steps;
            box(px-3,py-3,6,6,dark);
            box(px-2,py-2,4,4,steel);
          }
          bolt(u,v);
        }
        if (this.map.id === "FERRY") {
          box(x-8,y+5,16,5,"#151a3355");
          box(x-11,y-5,22,10,dark);
          box(x-8,y-9,16,18,dark);
          box(x-7,y-8,14,16,"#4e6385");
          box(x-6,y-7,12,9,"#86dafa");
          box(x-5,y-7,7,2,"#e3fffb");
          for (let row=0;row<6;row++) {
            for (let col=0;col<14;col++)
              box(x-7+col,y+2+row,1,1,(row+col)%7<4 ? "#ff443e" : light);
          }
          for (const side of [-10,7]) {
            box(x+side,y-6,3,12,dark);
            box(x+side+1,y-5,1,6,steel);
          }
          bolt(x,y-3);
          continue;
        }
        if (this.map.id === "KILN") {
          box(x-8,y-16,16,32,dark);
          for (let i=0; i<5; i++) {
            box(x-7,y-14+i*6,14,4,part.warning ? "#ffac36" : steel);
            box(x-6,y-13+i*6,12,2,part.warning ? "#fff0ac" : dark);
          }
          if (part.danger) for (let i=0; i<14; i++) {
            const fy = y+13-i*2;
            const height = 5 + (Math.floor(this.clock*21)+i*7)%13;
            box(x-7,fy-height,14,height+2,"#e83235");
            box(x-5,fy-height+3,10,height,"#ff8024");
            box(x-3,fy-3,6,6,"#fff29a");
          }
          continue;
        }
        if (this.map.id === "PRESS") {
          box(x-10,v-15,20,30,"#22122651");
          for (let i=0;i<5;i++) box(x-8,v-13+i*6,16,2,"#3017276e");
          box(x-4,v-50,8,y-v+51,dark);
          box(x-2,v-50,4,y-v+51,steel);
          box(x-9,v-54,18,10,dark);
          box(x-7,v-53,14,6,steel);
          bolt(x,v-50);
        }
        const left = x-Math.floor(w/2), top = y-Math.floor(h/2);
        box(left-1,top-1,w+2,h+2,dark);
        box(left+1,top+1,w-2,h-2,steel);
        box(left+1,top+1,w-2,2,"#91acc2");
        for (let i=0; i<w-2; i++) for (let j=0; j<5; j++)
          box(left+1+i,top+h-6+j,1,1,(i+j)%7<4 ? "#ff443e" : light);
        if (h >= 13) bolt(x,y-2);
        if (this.map.id === "PRESS") {
          for (let i=0; i<4; i++) {
            box(left+1+i*5,top+h,5,4,dark);
            box(left+2+i*5,top+h,3,3,steel);
          }
        }
      }
    }
    const bx = this.bell.x*16, by = this.bell.y*16;
    box(bx-13,by-29,26,5,dark);
    for (const side of [-12,9]) box(bx+side,by-26,4,28,dark);
    box(bx-11,by-28,22,2,light);
    box(bx-2,by-24,4,24,dark);
    for (let i=0; i<15; i++) {
      const half = i<3 ? 3 : i<11 ? 7 : 9;
      box(bx-half,by-19+i,half*2,1,dark);
      box(bx-half+1,by-18+i,half*2-2,1,this.open ? "#74ffe0" : gold);
    }
    box(bx-2,by-2,4,4,gold);
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.6;
      box(-offset.x/4,-offset.y/4,ctx.canvas.width/4,ctx.canvas.height/4,"#bdefff");
    }
    ctx.restore();
  }
}
