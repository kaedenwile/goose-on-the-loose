import { abilities, moveIndex, locations } from "./world.ts";
import type { Layer } from "./scenery.ts";
import { UNIT } from "./const.ts";
import type { Combat } from "./combat.ts";
import type { GameMap, Point } from "./map.ts";

const hub = { x: 9.1, y: 6.6 };
const radius = 3.25;
const blades = 5;
const gates = [
  { x: 15.5, y: 8, period: 2.1, open: 0.55 },
  { x: 21.5, y: 10, period: 1.6, open: 0.36 },
];
const rope = 4.25;
const flywheel = { x: 18.5, y: 8.5 };
const bell = { x: 27.5, y: 3 };

const recordKey = "goose.mill.best.v3";
export const millClue = "Miller’s log · The boar shut the pond inlet when the first nest flooded.";

function readBest() {
  try {
    const value = Number(localStorage.getItem(recordKey));
    if (Number.isFinite(value) && value > 0) return value;
  } catch { /* Private browsing */ }
}

export class Mill {
  private ropeCut = false;
  private primed = false;
  private clock = 0;
  private retry = 0;
  private failure = "";
  private impact: Point = { x: 0, y: 0 };
  private bridge = false;
  private result = "";
  private message = 0;
  private best = readBest();
  private startTime?: number;
  private nearBell = false;
  private lowering = 0;
  private position = 0;
  private readonly water;

  constructor(private map: GameMap, private wing: boolean, public unlocked: boolean) {
    this.water = map.tiles[5][6];
    this.setBridge(unlocked);
  }

  private setBridge(down: boolean) {
    this.bridge = down;
    this.lowering = 0;
    const tile = down ? this.map.tiles[3][4] : this.water;
    for (const row of [2, 3]) this.map.tiles[row].fill(tile, 6, 26);
  }

  get racing() { return this.unlocked && !this.bridge; }

  get timer() {
    const best = this.best ? "PB " + this.best.toFixed(2) + "s" : "";
    if (!this.racing) return best;
    const elapsed = this.startTime === undefined ? 0 : (performance.now() - this.startTime) / 1000;
    return elapsed.toFixed(2) + "s  " + best;
  }

  beginRace(p: Point, fight: Combat) {
    this.setBridge(false);
    this.startTime = undefined;
    this.message = 0;
    this.returnToStart(p, fight);
  }

  private returnToStart(p: Point, fight: Combat) {
    this.ropeCut = false;
    this.primed = false;
    this.retry = 0;
    this.nearBell = false;
    Object.assign(p, { x: this.map.start.x + 0.5, y: this.map.start.y + 0.5 });
    this.position = p.x;
    fight.enter();
    fight.aim = 0;
  }

  private ring() {
    if (this.racing && this.startTime !== undefined) {
      const time = (performance.now() - this.startTime) / 1000;
      const best = Math.min(readBest() ?? Infinity, this.best ?? Infinity);
      this.result = time.toFixed(2) + "s  ·  " + (time < best ? "New best!" : "Best " + best.toFixed(2) + "s");
      this.best = Math.min(time, best);
      try { localStorage.setItem(recordKey, String(this.best)); } catch { /* Session best only */ }
      this.message = 5;
    } else {
      this.result = "Bridge down · take the north door to the vault";
      this.message = 8;
    }
    this.unlocked = true;
    this.setBridge(true);
    this.lowering = 1.1;
  }

  camera(p: Point, width: number, height: number) {
    const clamp = (value: number, span: number, size: number) =>
      span >= size ? size / 2 : Math.min(size - span / 2, Math.max(span / 2, value));
    return { x: clamp(p.x, width, 32), y: clamp(p.y, height, 14) };
  }

  get hint() {
    if (this.retry > 0) return this.failure;
    if (!this.wing) return "Find " + abilities[moveIndex.edge].name + " in " + locations[abilities[moveIndex.edge].room];
    if (this.message > 0) return this.result;
    if (this.bridge) {
      if (this.nearBell) return "E · Race the mill again";
      return this.position >= 26 ? "Vault to the north · River Bend to the west" : "Cross the bridge to the vault";
    }
    if (this.racing && this.startTime === undefined) return "Time trial  ·  Dash through the rope to start";
    if (this.position >= 16.8 && !this.primed) return "E · Turn the brass wheel on the center deck";
    if (this.position >= 22.1) return "E · Ring the brass bell";
    return this.ropeCut ? "" : "Dash through the rope";
  }

  private angle() {
    return 2.55 - this.clock;
  }

  // The teeth retract above the gap, pause, then fall twice as fast.
  private lift(gate: typeof gates[number]) {
    const phase = this.clock % gate.period;
    return Math.max(0, Math.min(1, (phase - 0.44) / 0.32, (0.92 + gate.open - phase) / 0.16));
  }

  private hit(p: Point) {
    // The deck on the north bank passes underneath the machinery.
    if (p.y < 8) return "";
    const dx = p.x - hub.x, dy = p.y - hub.y;
    const pitch = 2 * Math.PI / blades;
    const angle = Math.atan2(dy, dx) - this.angle();
    const nearest = angle - Math.round(angle / pitch) * pitch;
    const distance = Math.hypot(dx, dy);
    // Test the radial arm and its wider paddle in the rotating wheel's coordinates.
    const along = distance * Math.cos(nearest);
    const across = Math.abs(distance * Math.sin(nearest));
    if (along < radius + 0.2 && (across < 0.4 || (along > radius - 0.5 && across < 0.8)))
      return "Paddle hit  ·  Follow a passing blade";
    for (const gate of gates) {
      const tip = gate.y + 1 - 1.25 * this.lift(gate);
      if (Math.abs(p.x - gate.x) < 0.52 && p.y < tip + 0.16)
        return "Gate hit  ·  Dash as the teeth rise";
    }
    return "";
  }

  step(dt: number, p: Point, fight: Combat, honk: boolean) {
    this.nearBell = Math.hypot(p.x - bell.x, p.y - bell.y) < 1.8;
    this.position = p.x;
    if (this.lowering > 0) this.lowering -= dt;
    if (this.message > 0) this.message -= dt;
    if (this.retry > 0) this.retry -= dt;
    this.clock += dt;
    if (this.bridge && honk && this.nearBell) {
      this.beginRace(p, fight);
      return;
    }
    if (!this.bridge && !this.ropeCut && p.y >= 8 && p.x >= rope - 0.3) {
      if (fight.dash > 0 && this.wing && Math.cos(fight.dashAngle) > 0.5) {
        this.ropeCut = true;
        // The machinery keeps its phase across cuts and misses. Only the first cut starts the timer.
        if (this.racing && this.startTime === undefined) this.startTime = performance.now();
      } else p.x = rope - 0.3;
    }
    if (!this.ropeCut && !this.bridge) return;
    if (!this.bridge && !this.primed && p.x >= 17 && p.x < 20 && p.y < 11) {
      if (honk && Math.hypot(p.x-flywheel.x, p.y-flywheel.y) <= 1.4) this.primed = true;
      else if (p.y > 9.4) {
        p.y = 9.4;
        fight.dash = 0;
      }
    }
    if (!this.bridge && this.ropeCut && !this.primed && p.x >= 20) {
      p.x = 19.7;
      fight.dash = 0;
    }

    const fell = this.map.tileAt(p).terrain === "water" && fight.dash <= 0;
    const failure = fell ? "In the current  ·  Dash from the edge" : this.hit(p);
    if (failure) {
      this.impact = { ...p };
      this.failure = failure;
      this.returnToStart(p, fight);
      this.retry = 0.85;
      return;
    }
    if (!this.bridge && this.primed && honk && this.nearBell) this.ring();
  }

  draw(ctx: CanvasRenderingContext2D, offset: Point, time: number, layers: Layer[]) {
    ctx.save();
    ctx.translate(offset.x, offset.y);
    // Four canvas pixels per sprite pixel, matching the park atlas.
    ctx.scale(UNIT / 16, UNIT / 16);
    const ink = "#211f37", steel = "#48506a", glint = "#98a7bb";
    const gold = "#ffcf61", cream = "#fff4cf", red = "#ff443d";
    const darkRed = "#8a2433";
    function box(x: number, y: number, w: number, h: number, color: string) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    function bolt(x: number, y: number) {
      box(x-1, y-1, 3, 3, ink);
      box(x-1, y-1, 2, 2, glint);
    }
    function post(x: number, y: number) {
      box(x-5, y, 10, 10, ink);
      box(x-4, y+1, 8, 8, "#854339");
      box(x-4, y+1, 8, 3, "#e6a75c");
      box(x-5, y+5, 10, 3, steel);
      bolt(x, y+5);
    }
    function deck(from: number, to: number, row: number, height = 2) {
      const left = from*16, y = row*16, width = (to-from)*16, h = height*16;
      box(left, y+2, width, h+3, "#111b36aa");
      box(left, y, width, h+2, ink);
      box(left, y+1, width, h-2, "#7d4236");
      for (let x = left; x < left + width; x += 8) {
        const tone = (x / 8) % 3 === 0 ? "#c58752" : "#d69860";
        box(x, y, 7, h-2, tone);
        box(x, y, 7, 2, "#ffda87");
        box(x, y+h-4, 7, 3, "#a25940");
        box(x+2, y+4+(x*3)%7, 1, 4, "#a2594077");
        for (const edge of [2, h-5]) box(x+3, y+edge, 1, 1, ink);
      }
      for (const x of [left, left+width-3]) {
        box(x, y, 3, h, ink);
        box(x+1, y+1, 1, h-2, glint);
      }
    }
    function striped(x: number, y: number, width: number, height: number) {
      box(x, y, width, height, ink);
      for (let row = 1; row < height-1; row++) {
        for (let col = 1; col < width-1; col++) {
          box(x+col, y+row, 1, 1, (row+col)%7 < 3 ? cream : red);
        }
      }
    }

    // The center of each sluice flows faster than the banks.
    const flow = time / 1000;
    for (let i = 0; i < 72; i++) {
      const x = 100 + (i * 47) % 309;
      const y = 18 + (i * 37 + flow * (11 + i%5)) % 169;
      const drift = Math.sin(y/12 + i) * 2;
      if (this.bridge && y < 65) continue;
      box(x + drift, y, 3+i%4, 1, "#79b8ca77");
      box(x + drift - 1, y-1, 2, 1, "#38759399");
    }
    for (const gate of gates) {
      const x = gate.x * 16;
      const surge = flow + gate.x * 3;
      box(x-24, 16, 48, 176, ink);
      for (const edge of [-24, 16]) {
        for (let y = 16; y < 192; y += 8) {
          box(x+edge, y, 8, 7, steel);
          box(x+edge, y, 8, 1, glint);
          box(x+edge+2, y+2, 4, 3, "#687390");
        }
      }
      box(x-15, 16, 30, 176, "#153950");
      box(x-12, 16, 24, 176, "#1d647b");
      box(x-7, 16, 14, 176, "#237e91");
      for (let lane = -6; lane <= 6; lane++) {
        const speed = 80 - Math.abs(lane) * 7;
        for (let i = 0; i < 6; i++) {
          const y = 16 + (i*29 + lane*lane*7 + (lane+6)*13 + surge*speed) % 164;
          const col = x + lane*2 + Math.sin(y/9 + lane);
          box(col, y, 2, 9, "#72d2d455");
          box(col, y+8, 2, 2, "#aaf2f2ae");
        }
      }
      // Standing waves break below the weir and at the tail of each channel.
      for (const lip of [gate.y*16+17, 182]) {
        for (let i = 0; i < 15; i++) {
          const crest = (i*7 + surge*30) % 11;
          const col = x - 15 + i*2;
          box(col, lip+crest, 2, 3, "#65c8cf");
          box(col, lip+crest-1, 2, 2, "#c8f8ea");
        }
      }
    }
    deck(5, 13, 8);
    deck(13, 15, 8, 1);
    deck(16, 17, 8, 1);
    deck(17, 20, 8, 3);
    deck(20, 21, 10, 1);
    deck(22, 26, 10, 1);
    // Cross beams, rim bolts on the central landing.
    for (const edge of [128, 171]) {
      box(272, edge, 48, 5, ink);
      box(273, edge+1, 46, 3, "#865039");
      box(273, edge+1, 46, 1, gold);
      for (const x of [276, 291, 305, 316]) bolt(x, edge+2);
    }
    for (const x of [272, 316]) {
      box(x, 145, 4, 14, ink);
      box(x+1, 146, 2, 12, "#875035");
    }
    if (!this.bridge) {
      // Raised drawbridge leaves, with paired iron chains and brass hinges.
      for (const x of [96, 416]) {
        const side = x === 96 ? 1 : -1;
        const left = side === 1 ? x : x-27;
        box(left, 34, 27, 34, "#101834aa");
        box(left, 20, 27, 43, ink);
        for (let i = 0; i < 6; i++) {
          box(left+1, 22+i*6, 25, 5, "#b4673b");
          box(left+1, 22+i*6, 25, 1, "#efb660");
        }
        for (const rail of [left+3, left+21]) {
          box(rail, 20, 3, 43, ink);
          box(rail+1, 20, 1, 43, steel);
          for (const y of [24, 59]) bolt(rail+1, y);
        }
        for (const y of [29, 55]) {
          post(x, y);
          for (let j = 1; j < 6; j++) {
            box(x+side*j*3-1, y+4-j*2, 4, 3, ink);
            box(x+side*j*3, y+4-j*2, 2, 1, glint);
          }
        }
        bolt(left+13, 41);
      }
    }

    if (this.bridge) {
      deck(6, 26, 2);
      if (this.lowering > 0) {
        const width = Math.ceil(160 * this.lowering / 1.1);
        for (let i = 0; i < width; i += 3) {
          const h = 1 + (i * 7) % 5;
          for (const x of [96+i, 416-i]) {
            box(x, 66, 3, h, "#83ebe8");
            box(x+1, 66+h, 2, 1, cream);
            box(x, 28-h, 3, h, "#c4fff2");
          }
        }
      }
      for (const edge of [30, 63]) {
        box(96, edge, 320, 3, ink);
        box(96, edge, 320, 1, gold);
        for (let x = 96; x <= 416; x += 32) bolt(x, edge+1);
      }
    }
    // The upper crossing goes behind the wheel. The lower boards and
    // the player on them sit in front of its axle.
    layers.push({ y: hub.y, draw: () => {
      ctx.save();
      ctx.translate(offset.x, offset.y);
      ctx.scale(UNIT / 16, UNIT / 16);
      ctx.save();
      ctx.translate(hub.x * 16, Math.round(hub.y * 16));
      ctx.rotate(this.angle());
      for (const r of [28, 36]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = steel;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = glint;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      for (let i = 0; i < blades; i++) {
        ctx.rotate(Math.PI * 2 / blades);
        box(0, -5, 48, 10, ink);
        box(0, -4, 47, 8, steel);
        box(0, -4, 47, 1, glint);
        box(15, -2, 31, 4, darkRed);
        box(15, -2, 31, 2, red);
        for (const x of [18, 28, 36]) bolt(x, 0);
        box(44, -12, 9, 24, ink);
        box(45, -11, 7, 22, darkRed);
        striped(45, -11, 8, 22);
        for (const y of [-10, -4, 2, 8]) {
          box(52, y, 2, 4, red);
          box(54, y+1, 2, 2, cream);
        }
        bolt(48, -8);
        bolt(48, 8);
      }
      ctx.restore();
      const cx = Math.round(hub.x * 16), axle = Math.round(hub.y * 16);
      for (let y = -12; y <= 12; y++) {
        const w = Math.min(12, 18 - Math.abs(y));
        box(cx-w, axle+y, w*2, 1, ink);
        box(cx+2-w, axle+y, w*2-4, 1, y < -7 ? cream : y < 4 ? gold : "#b26436");
      }
      box(cx-6, axle-6, 12, 12, ink);
      box(cx-4, axle-4, 8, 8, steel);
      bolt(cx, axle);
      ctx.restore();
    }});

    if (!this.bridge) {
      const x = flywheel.x*16, y = flywheel.y*16;
      box(x-9,y-8,18,16,ink);
      box(x-7,y-6,14,12,this.primed ? "#6df5d4" : gold);
      box(x-5,y-4,10,8,ink);
      for (let i=0; i<4; i++) {
        const a = i*Math.PI/2 + this.clock*(this.primed ? 4 : 0.55);
        box(x+Math.cos(a)*4-1,y+Math.sin(a)*4-1,3,3, "#fff7d5");
      }
      bolt(x,y);
      if (!this.primed) {
        box(272,150,48,6,ink);
        for (let i=0; i<8; i++) box(274+i*6,151,4,4,gold);
      }
    }
    if (!this.ropeCut && !this.bridge) {
      for (const y of [118, 160]) post(rope*16, y);
      box(rope*16-2, 128, 5, 32, ink);
      for (let y = 128; y < 160; y += 4) {
        box(rope*16-1, y, 3, 4, "#bc6233");
        box(rope*16-1, y, 3, 2, gold);
      }
    }
    for (const gate of gates) {
      const x = gate.x*16, y = gate.y*16;
      const lift = this.lift(gate);
      const tip = y + 16 - Math.round(lift*20);
      // The same iron bindings finish both banks of each jump.
      for (const edge of [-11, 8]) {
        box(x+edge, y, 3, 16, ink);
        box(x+edge+1, y+1, 1, 14, glint);
        bolt(x+edge+1, y+3);
        bolt(x+edge+1, y+12);
      }
      box(x-6, y-24, 12, 21, ink);
      box(x-5, y-22, 10, 18, steel);
      for (let i = 0; i < 5; i++) box(x-3, y-20+i*4, 6, 2, ink);
      box(x-5, y-22, 10, tip-y+18, ink);
      box(x-4, y-21, 8, tip-y+16, steel);
      box(x-3, y-21, 2, tip-y+16, glint);
      striped(x-6, tip-10, 12, 7);
      for (let i = -5; i <= 3; i += 4) {
        box(x+i, tip-4, 4, 2, red);
        box(x+i+1, tip-2, 2, 2, cream);
      }
      // The exposed length of the piston shows the gate's travel.
      box(x-7, y-26, 14, 6, ink);
      box(x-6, y-25, 12, 3, steel);
      box(x-6, y-25, 12, 1, glint);
      bolt(x-4, y-23);
      bolt(x+4, y-23);
    }

    // A brass bell hangs from the far-bank winch.
    const x = bell.x*16, y = bell.y*16;
    // Slate shingles over oak brackets frame the bell house.
    for (let i = 0; i < 13; i++) {
      const half = 6 + i;
      box(x-half-1, y-33+i, half*2+3, 2, ink);
      box(x-half, y-33+i, half*2+1, 1, i%4 === 0 ? glint : steel);
    }
    box(x-18, y-21, 37, 3, ink);
    box(x-17, y-21, 35, 1, gold);
    for (const side of [-12, 9]) box(x+side, y-20, 4, 22, ink);
    box(x-14, y-22, 29, 5, ink);
    box(x-13, y-21, 27, 2, "#d7995a");
    box(x-2, y-18, 5, 6, ink);
    box(x-3, y-3, 7, 6, ink);
    box(x-2, y-2, 5, 4, gold);
    for (let i = 0; i < 12; i++) {
      const half = i < 2 ? 3 : i > 8 ? 8 : 6;
      box(x-half-1, y-15+i, half*2+3, 2, ink);
      box(x-half, y-15+i, half*2+1, 1, gold);
      box(x-half+1, y-15+i, 2, 1, cream);
    }
    if (this.retry > 0.3) {
      const spread = 2 + (0.85 - this.retry) * 24;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        box(this.impact.x*16 + spread*Math.cos(a), this.impact.y*16 + spread*Math.sin(a), 3, 3, cream);
      }
    }
    ctx.restore();
  }
}
