import { moveIndex, knowsMove, chestRequirement, guardians, tier, abilities, spillways, charts, treasure, hearts, gateLock, courses } from "./world.ts";
import { wet, GameMap, allows, type Habitat, type Point, type Species } from "./map.ts";
import { doPhysics } from "./physics.ts";

export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
export const heading = (a: number) => ({ x: Math.cos(a), y: Math.sin(a) });

// Limited traction makes turns gradual on ice and preserves a short coast.
function glide(velocity: Point, previous: Point, dt: number) {
  const dx = velocity.x - previous.x;
  const dy = velocity.y - previous.y;
  const traction = velocity.x || velocity.y ? 6 : 3;
  const change = Math.min(1, traction * dt / (Math.hypot(dx, dy) || 1));
  velocity.x = previous.x + dx * change;
  velocity.y = previous.y + dy * change;
}

const kinds = {
  pike:     { hp: 3, speed: 2.8, range: 4.6, wind: .72, reach: 5.2, rest: 1.15 },
  fox:      { hp: 2, speed: 2.1, range: 1.9, wind: .4, reach: 2.5, rest: .78 },
  adder:    { hp: 2, speed: 1.5, range: 6.5, wind: .65, reach: 0, rest: 1.55 },
  boar:     { hp: 4, speed: 1.7, range: 4.2, wind: .76, reach: 5, rest: 1.16 },
  wolf:     { hp: 4, speed: 2.6, range: 3, wind: .53, reach: 3.8, rest: .92 },
  mink:     { hp: 2, speed: 2.7, range: 2.1, wind: .37, reach: 2.6, rest: .6 },
  crab:     { hp: 3, speed: 1.8, range: 1.55, wind: .68, reach: 0, rest: .8 },
  tortoise: { hp: 5, speed: 1.2, range: 2.4, wind: .88, reach: 0, rest: 1.4 },
  heron:    { hp: 3, speed: 2, range: 5, wind: .69, reach: 5.7, rest: 1.18 },
  hawk:     { hp: 3, speed: 2.45, range: 5.5, wind: .73, reach: 6.4, rest: 1.12 },
  moth:     { hp: 3, speed: 2, range: 7, wind: .8, reach: 0, rest: 1.75 },
  newt:     { hp: 4, speed: 1.9, range: 5, wind: .9, reach: 0, rest: 1.9 },
  brood:    { hp: 6, speed: 1.4, range: 7, wind: 1.1, reach: 0, rest: 2.8 },
  fry:      { hp: 1, speed: 2.9, range: 1.8, wind: .48, reach: 2.15, rest: 1.1 },
  boss:     { hp: 48, speed: 2.4, range: 8, wind: .85, reach: 8, rest: 1.12 },
};

const strikeReach = 1.38;
const featherSpeed = 8, featherLife = 1.1;
const shoreSpeed = 5.5, shoreRange = 10;
type ShoreAttack = "snap" | "water" | "stone";
type Projectile = {
  pos: Point; angle: number; friendly: boolean; life: number; speed: number; turns: boolean;
  element?: "water" | "stone";
};
type Impact = { pos: Point; life: number; red: boolean };
export type Hazard = { pos: Point; radius: number; delay: number; life: number };
const landAnimals = new Set<Species>(["fox", "wolf", "boar", "tortoise", "boss"]);
const body = { x: 0.31, y: 0.26 };

export class Enemy {
  pos: Point;
  readonly stats;
  hp: number;
  mode: "seek" | "wind" | "rush" | "recover" = "seek";
  timer = 0;
  aim = 0;
  flash = 0;
  stride = 0;
  velocity = { x: 0, y: 0 };
  attacks = 0;
  stomp = false;
  followUp = 0;
  phase = 1;
  target?: Point;
  shore?: ShoreAttack;
  constructor(readonly kind: Species, readonly spawn: Point, readonly rank = 1,
              readonly title?: string, readonly summoned = false) {
    this.pos = { ...spawn };
    const base = kinds[kind];
    this.stats = {
      ...base, hp: base.hp + (rank - 1) * (kind === "boar" ? 2 : 1),
      speed: base.speed * (1 + 0.1 * (rank - 1)),
      wind: base.wind * (1 - 0.08 * (rank - 1)),
    };
    if (this.title) {
      this.stats.hp = 12 + rank * 2;
      this.stats.rest *= 0.86;
    }
    this.hp = this.stats.hp;
  }

  get radius() {
    if (this.title || this.kind === "brood") return 0.62;
    if (this.kind === "boss") return 0.85;
    if (this.kind === "boar" || this.kind === "tortoise") return 0.5;
    return 0.32;
  }

  get furious() {
    return this.phase > 1;
  }

  get habitat(): Habitat {
    if (this.kind === "pike" || this.kind === "brood" || this.kind === "fry") return "water";
    if (landAnimals.has(this.kind)) return "land";
    return "both";
  }

  get needsFooting() {
    return this.kind === "mink" || this.kind === "adder";
  }

  swimming(map: GameMap) {
    return wet(map.tileAt(this.pos)) &&
      (this.needsFooting || this.kind === "newt" || this.habitat === "water");
  }

  canAttack(map: GameMap, player: Point) {
    if (this.needsFooting && this.swimming(map)) return false;
    return allows(map.tileAt(player), this.habitat);
  }

  get snapReach() { return strikeReach + this.radius; }

  shoreAttack(map: GameMap, player: Point, distance: number, feathers: boolean): ShoreAttack | undefined {
    const fish = this.kind === "pike" || this.kind === "brood";
    if (!fish && this.kind !== "fox" && this.kind !== "boar" && this.kind !== "wolf") return;
    // The bank stops pursuit, but a clear strike or shot can cross it.
    const reach = fish ? this.stats.range : this.snapReach;
    if (distance > reach && !feathers) return;
    if (!clearLine(map, this.pos, player)) return;
    if (fish) return "water";
    return distance <= reach ? "snap" : "stone";
  }

  move(map: GameMap, direction: Point, amount: number) {
    this.pos = doPhysics(map, amount / map.tileAt(this.pos).speed, this.pos, direction, body, this.habitat);
  }

  chargeLength(map: GameMap) {
    const reach = this.shore === "snap" ? this.snapReach : this.shore ? shoreRange : this.stats.reach;
    if (!reach) return 7; // Projectiles
    const direction = heading(this.aim);
    // Stop the warning at the first obstruction, before wall sliding.
    for (let step = 1; step <= Math.ceil(reach * 8); step++) {
      const distance = Math.min(step / 8, reach);
      const tip = { x: this.pos.x + direction.x * distance, y: this.pos.y + direction.y * distance };
      const tile = map.tileAt(tip);
      if ((!this.shore && !allows(tile, this.habitat)) || map.blocksPoint(tip)) return (step - 1) / 8;
    }
    return reach;
  }

  get flying() {
    return this.kind === "hawk" || this.kind === "moth";
  }

  get burstRadius() {
    if (this.title && this.stomp) return 2.2;
    if (this.kind === "crab") return 1.55;
    if (this.kind === "tortoise") return 2.1;
    return this.stomp ? 2.45 : 0;
  }

  begin(mode: Enemy["mode"], seconds: number) {
    if (mode !== "seek") this.velocity = { x: 0, y: 0 };
    if (mode === "seek") this.shore = undefined;
    this.mode = mode;
    this.timer = seconds;
  }
}


function clearLine(map: GameMap, a: Point, b: Point, habitat: Habitat = "both") {
  const steps = Math.ceil(gap(a, b) * 6);
  for (let i = 1; i < steps; i++) {
    const point = { x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps };
    if (map.blocksPoint(point) || (habitat !== "both" && !allows(map.tileAt(point), habitat))) return false;
  }
  return true;
}

// Pursuers in each habitat share a breadth-first tree rooted at the goose.
function routes(map: GameMap, player: Point, habitat: Habitat) {
  const queue = [{ x: Math.floor(player.x) + 0.5, y: Math.floor(player.y) + 0.5 }];
  // Terrain tiles are shared, so index the tree by location, not by tile.
  const path = new Map<string, Point>();
  path.set(queue[0].x + "," + queue[0].y, queue[0]);
  for (const pos of queue) {
    for (const [dx, dy] of [[1,0],[0,1],[-1,0],[0,-1]]) {
      const cell = { x: pos.x + dx, y: pos.y + dy };
      const id = cell.x + "," + cell.y;
      const tile = map.tileAt(cell);
      if (path.has(id) || tile.barrier) continue;
      // Flood out to the nearest bank when the target is out of habitat.
      // Once on that bank, a path cannot cut back through the water.
      if (!allows(tile, habitat) && allows(map.tileAt(pos), habitat)) continue;
      path.set(id, pos);
      queue.push(cell);
    }
  }
  return path;
}

export class Encounter {
  foes: Enemy[];
  pools: Hazard[] = [];
  shots: Projectile[] = [];
  drops: Point[] = [];
  impacts: Impact[] = [];
  private paths = new Map<Habitat, Map<string, Point>>();
  private goal = "";

  constructor(readonly map: GameMap) {
    const band = tier(map.id);
    const guardian = guardians[map.id];
    this.foes = map.enemies.map((e, index) => {
      if (guardian?.kind === e.kind) return new Enemy(e.kind, e.pos, 1, guardian.name);
      const familiar = ["fox", "adder", "boar"].includes(e.kind);
      const rank = !familiar ? 1 : band >= 6 ? 3 : band >= 4 || (band === 2 && index % 2 === 0) ? 2 : 1;
      return new Enemy(e.kind, e.pos, rank);
    });
  }

  approach(enemy: Enemy, player: Point) {
    const target = Math.floor(player.x) + "," + Math.floor(player.y);
    if (this.goal !== target) {
      this.goal = target;
      this.paths.clear();
    }
    const habitat = enemy.habitat;
    let path = this.paths.get(habitat);
    if (!path) {
      path = routes(this.map, player, habitat);
      this.paths.set(habitat, path);
    }
    const pos = enemy.pos;
    return path.get((Math.floor(pos.x) + 0.5) + "," + (Math.floor(pos.y) + 0.5)) ?? player;
  }

  reset() {
    this.foes = this.foes.filter(f => !f.summoned);
    if (this.foes.some(f => f.kind === "boss")) {
      // Phase reinforcements belong to the attempt, not the next retry.
      this.foes = this.foes.filter(f => f.kind === "boss");
    }
    this.foes = this.foes.map(e => new Enemy(e.kind, e.spawn, e.rank, e.title));
    this.pools = [];
    this.shots = [];
    this.impacts = [];
  }
}

export type Controls = { move: Point; strike: boolean; honk: boolean; dodge: boolean; volley?: boolean; splash?: boolean };
export const cooldowns = { wave: 2.2, pulse: 3.2, dodge: 0.82, quills: 2.4, cooldown: 0.34 };

export class Combat {
  constructor(readonly visited = new Set<string>()) {}

  readonly opened = new Set<string>();
  readonly charts = new Set<string>();
  // Time since the current chest was opened. Already looted rooms start at rest.
  rewardAge = Infinity;
  readonly bridges = new Set<string>();
  // An entry is a dropped key until collected, then null until spent here.
  readonly keys = new Map<string, Point | null>();
  revision = 0;
  get millOpen() { return this.bridges.has("MILL"); }
  health = 6;
  maxHealth = 6;
  kills = 0;
  readonly victories = new Set<string>();
  outcome: "summit" | "" = "";
  hurt = 0;
  grace = 1;
  dodge = 0;
  dash = 0;
  swing = 0;
  cooldown = 0;
  pulse = 0;
  quills = 0;
  wave = 0;
  splashAt: Point = { x: 0, y: 0 };
  aim = Math.PI;
  slash = 0;
  dashAngle = 0;
  combo = 1;
  freeze = 0;

  message = "";
  chestMessage = false;
  toast = 0;
  private lastDefeat: Point = { x: 0, y: 0 };
  private slide = { x: 0, y: 0 };
  private dashHits = new Set<Enemy>();

  get won() { return this.outcome !== ""; }
  get rivers() { return Object.keys(spillways).filter(id => this.opened.has(id)).length; }
  get crossed() { return courses.filter(id => this.bridges.has(id)).length; }
  readonly startingMoves = new Set<string>();
  hasSkill(index: number) {
    return knowsMove(this, index);
  }
  done(id: string) {
    if (charts[id]) return this.charts.has(id);
    return this.opened.has(id) || this.bridges.has(id) || (this.victories.has(id) && !this.keys.has(id));
  }

  pendingChart(map: GameMap) {
    return this.victories.has(map.id) && !this.charts.has(map.id) ? map.chart : undefined;
  }

  nearChest(map: GameMap, player: Point) {
    return !!map.chest && gap(player, map.chest) <= 1.4;
  }

  private collect(room: Encounter, player: Point, honk: boolean) {
    const { id, chest } = room.map;
    if (!this.health || this.won || room.foes.length || !room.map.enemies.length) return;
    if (!this.victories.has(id)) {
      room.shots = [];
      room.pools = [];
      this.victories.add(id);
      this.revision++;
      if (chest && !this.opened.has(id)) {
        // A ranged kill can land beyond the edge of a dive or a rapid.
        const tile = room.map.tileAt(this.lastDefeat);
        const outOfReach = (tile.terrain === "deep" && !this.hasSkill(moveIndex.dive)) || !!tile.current;
        this.keys.set(id, { ...(outOfReach ? player : this.lastDefeat) });
      }
      if (room.map.chart) this.announce("River chart · walk over it to collect", 3);
      return;
    }
    const chart = this.pendingChart(room.map);
    if (chart && gap(player, chart) < 0.82 && clearLine(room.map, player, chart)) {
      this.charts.add(id);
      this.revision++;
      this.announce(this.opened.has(charts[id]) ? "River chart · tributary already open" :
        "River chart · blue drop marks a tributary on the map", 4);
    }
    if (!chest || this.opened.has(id)) return;
    const key = this.keys.get(id);
    if (key && gap(player, key) < 0.82 && clearLine(room.map, player, key)) {
      this.keys.set(id, null);
      this.toast = 0;
      this.revision++;
      return;
    }
    if (!honk || this.keys.get(id) !== null || !this.nearChest(room.map, player)) return;
    const lock = chestRequirement(this, id);
    if (lock) {
      this.announce(lock, 2, true);
      return;
    }
    this.keys.delete(id);
    this.opened.add(id);
    this.rewardAge = 0;
    this.revision++;
    if (hearts.has(id)) this.maxHealth++;
    if (id === "VAULT") this.maxHealth += 2;
    const skill = this.startingMoves.has(id) ? undefined : abilities.find(a => a.room === id);
    if (skill || spillways[id]) this.health = Math.min(this.maxHealth, this.health + 2);
    else this.health = this.maxHealth;
    const message = this.startingMoves.has(id) ? "Hearts restored" : skill ? skill.name + " · " + skill.effect :
      spillways[id] ? spillways[id] + " flowing · " + this.rivers + "/4 tributaries" : treasure(id);
    this.announce(message, spillways[id] ? 5 : 4, true);
  }

  announce(message: string, seconds = 3, atChest = false) {
    this.chestMessage = atChest;
    this.message = message;
    this.toast = seconds;
  }

  enter() {
    this.rewardAge = Infinity;
    this.grace = 1;
    this.wave = 0;
    this.freeze = this.cooldown = this.toast = this.quills = 0;
    this.hurt = this.dash = this.dodge = this.swing = this.pulse = 0;
    this.slide = { x: 0, y: 0 };
  }

  private move(map: GameMap, pos: Point, dir: Point, amount: number, shape: Point) {
    return doPhysics(map, amount / map.tileAt(pos).speed, pos, dir, shape, this.hasSkill(moveIndex.dive) ? "both" : "shallows");
  }

  private hit(room: Encounter, foe: Enemy, damage: number, dir: number, pierce = false) {
    if (foe.hp <= 0 || this.won || !this.health) return;
    // A tortoise turns its shell into the blow. Honk to expose it or flank it.
    if (!pierce && foe.kind === "tortoise" && foe.mode !== "recover" && Math.cos(dir - foe.aim) < -0.25) {
      room.impacts.push({ pos: { ...foe.pos }, life: 0.18, red: false });
      if (this.toast <= 0) this.announce(this.hasSkill(moveIndex.honk) ? "Shell facing you · honk or flank it" : "Shell facing you · strike from behind", 1.7);
      return;
    }
    if (foe.kind === "boss" && foe.mode === "rush" && !pierce) return;
    foe.hp -= damage;
    foe.flash = 0.14;
    this.freeze = 0.044;
    room.impacts.push({ pos: { ...foe.pos }, life: 0.24, red: false });
    if (foe.kind !== "boss" && !foe.title) {
      foe.move(room.map, heading(dir), 0.24);
      if (foe.kind === "fox" && foe.rank === 1) foe.begin("recover", 0.24);
    }
    if (foe.hp > 0) return;
    this.lastDefeat = foe.pos;
    if (!foe.summoned) this.kills++;
    if (foe.kind === "boss" && this.health && !gateLock("", "PEAK", this)) this.outcome = "summit";
    if (!foe.summoned && this.kills % 3 === 0) room.drops.push({ ...foe.pos });
  }

  burn() {
    if (this.grace > 0 || this.health <= 0) return;
    this.health--;
    this.hurt = 0.28;
    this.grace = 1.03;
    this.dash = 0;
    this.announce("Scorched · wait for dark iron", 1.35);
  }

  private damage(room: Encounter, player: Point, source: Point, amount: number, shape: Point) {
    if (this.grace > 0 || this.dash > 0 || !this.health || this.won) return;
    this.health = Math.max(0, this.health - amount);
    this.hurt = 0.28;
    this.grace = 1.03;
    room.impacts.push({ pos: { ...player }, life: 0.28, red: true });
    Object.assign(player, this.move(room.map, player, heading(angle(source, player)), 0.42, shape));
  }

  private nearest(room: Encounter, player: Point, range: number) {
    let dir = this.aim;
    let closest = Infinity;
    for (const foe of room.foes) {
      const d = gap(player, foe.pos);
      if (foe.hp > 0 && d < closest && d < range + foe.radius && clearLine(room.map, player, foe.pos)) {
        closest = d;
        dir = angle(player, foe.pos);
      }
    }
    return dir;
  }

  private strike(room: Encounter, player: Point) {
    this.slash = this.nearest(room, player, strikeReach);
    this.combo *= -1;
    this.swing = 0.21;
    for (const foe of room.foes) {
      if (gap(player, foe.pos) > strikeReach + foe.radius) continue;
      const dir = angle(player, foe.pos);
      if (Math.cos(dir - this.slash) > -0.14 && clearLine(room.map, player, foe.pos))
        this.hit(room, foe, 1, dir);
    }
  }

  private splash(room: Encounter, player: Point) {
    if (!wet(room.map.tileAt(player))) {
      this.announce("Splash needs water", 1.2);
      return;
    }
    this.wave = cooldowns.wave;
    this.splashAt = { ...player };
    for (const foe of room.foes) {
      if (gap(player, foe.pos) <= 2.8 + foe.radius && clearLine(room.map, player, foe.pos))
        this.hit(room, foe, 2, angle(player, foe.pos), true);
    }
  }

  private honk(room: Encounter, player: Point) {
    this.pulse = cooldowns.pulse;
    for (const foe of room.foes) {
      if (gap(player, foe.pos) > 3.1 || !clearLine(room.map, player, foe.pos) || foe.kind === "boss" || foe.title) continue;
      foe.begin("recover", foe.rank > 1 ? 0.85 : 1.3);
      foe.followUp = 0;
      foe.move(room.map, heading(angle(player, foe.pos)), 0.6);
    }
    if (!this.hasSkill(moveIndex.reflect)) return;
    for (const shot of room.shots) {
      if (!shot.friendly && gap(shot.pos, player) <= 3.1 && clearLine(room.map, player, shot.pos)) {
        shot.angle += Math.PI;
        shot.friendly = true;
        shot.turns = false;
        shot.life = 2;
      }
    }
  }

  private wind(foe: Enemy, player: Point, chain = false) {
    const boss = foe.kind === "boss";
    if (!chain) {
      foe.attacks++;
      foe.stomp = boss && foe.attacks % (foe.phase === 3 ? 2 : 3) === 0;
      if (!foe.shore && !foe.stomp && (foe.kind === "wolf" || (foe.kind === "fox" && foe.rank > 1)
          || (boss && foe.phase > 1))) foe.followUp = 1;
    }
    foe.aim = angle(foe.pos, player);
    if (foe.kind === "hawk") foe.target = { ...player };
    foe.begin("wind", chain ? 0.38 : foe.stats.wind / (foe.furious ? 1.2 : 1));
  }

  private volley(room: Encounter, foe: Enemy) {
    const radial = foe.stomp || foe.kind === "tortoise";
    const count = foe.stomp ? (foe.title ? 8 : 8 + foe.phase * 3) : foe.kind === "adder" ? foe.rank * 2 - 1 :
      foe.kind === "moth" ? 3 : foe.kind === "tortoise" ? 6 : 1;
    for (let i = 0; i < count; i++) {
      const offset = radial ? i * Math.PI * 2 / count : (i - (count - 1) / 2) * 0.24;
      room.shots.push({ pos: { ...foe.pos }, angle: foe.aim + offset, life: 2.7,
        speed: foe.kind === "moth" ? 2.75 : 5, friendly: false, turns: foe.kind === "moth" });
    }
  }

  private enemyStep(room: Encounter, foe: Enemy, player: Point, dt: number, shape: Point) {
    const map = room.map;
    const ground = map.tileAt(foe.pos);
    if (ground.current && !foe.flying && foe.mode !== "rush") {
      foe.move(map, ground.current, dt);
    }
    const d = gap(foe.pos, player);
    const boss = foe.kind === "boss";
    if (foe.title && foe.phase === 1 && foe.hp <= foe.stats.hp / 2) {
      foe.phase = 2;
      foe.stomp = true;
      foe.followUp = 0;
      foe.target = undefined;
      foe.shore = undefined;
      foe.begin("wind", 1.05);
      this.announce(foe.title + " · dodge the ring", 2);
    }
    const speed = foe.furious ? 1.24 : 1;
    foe.timer -= dt;
    foe.flash -= dt;
    if (boss && foe.hp <= (3 - foe.phase) * 16 && foe.phase < 3) {
      foe.phase++;
      foe.followUp = 0;
      foe.stomp = true;
      foe.begin("wind", 1.05);
      room.shots = [];
      const side = foe.phase === 2 ? 1 : -1;
      room.foes.push(new Enemy(foe.phase === 2 ? "hawk" : "wolf", { x: 10.5 + 4 * side, y: 3.5 }));
      this.announce(foe.phase === 2 ? "The crest breaks · watch for a second charge" : "Last stand · dodge the rings", 2);
      return;
    }
    if (foe.mode === "recover") {
      if (foe.timer <= 0) {
        if (foe.followUp) {
          foe.followUp--;
          this.wind(foe, player, true);
        } else foe.begin("seek", 0);
      }
      return;
    }
    if (foe.mode === "seek") {
      // During a feather volley, enemies in its path can answer across the bank.
      const inVolleyRange = this.quills > 0 && d <= featherSpeed * featherLife + foe.radius;
      if (!inVolleyRange && d > (boss || foe.title ? 22 : 8.5 + foe.rank / 2)) return;
      const direct = clearLine(map, foe.pos, player, foe.habitat);
      foe.aim = angle(foe.pos, player);
      const reachable = direct && foe.canAttack(map, player);
      foe.shore = reachable ? undefined : foe.shoreAttack(map, player, d, inVolleyRange);
      if (foe.shore || (reachable && d < foe.stats.range)) {
        this.wind(foe, player);
      } else {
        const goal = direct ? player : room.approach(foe, player);
        const dir = heading(angle(foe.pos, goal));
        // Crabs approach sideways.
        const lateral = foe.kind === "crab" && direct ? Math.sin(foe.stride * 1.5 + 0.6) * 0.74 : 0;
        const direction = lateral ? heading(foe.aim + lateral) : dir;
        const old = foe.pos;
        const tile = map.tileAt(old);
        const factor = foe.flying || foe.swimming(map) ? 1 : tile.speed / 3;
        const pace = foe.stats.speed * (foe.furious ? 1.25 : 1) * factor;
        const velocity = { x: direction.x * pace, y: direction.y * pace };
        if (!foe.flying && tile.surface === "ice") glide(velocity, foe.velocity, dt);
        foe.velocity = velocity;
        foe.move(map, velocity, Math.min(dt, gap(old, goal) / pace));
        foe.stride += gap(old, foe.pos);
      }
      return;
    }
    if (foe.mode === "wind") {
      if (foe.needsFooting && foe.swimming(map)) {
        foe.begin("seek", 0);
        return;
      }
      if (foe.timer > 0) return;
      if (foe.kind === "brood" && !foe.shore) {
        // Search the water around the nest, away from the goose and solid reefs.
        let count = room.foes.filter(f => f.summoned && f.hp > 0).length;
        const limit = Math.min(5, count + 2);
        for (let i=0; i<10 && count < limit; i++) {
          const dir = heading(foe.aim + i * Math.PI / 5);
          const spawn = { x: foe.pos.x + dir.x * 1.55, y: foe.pos.y + dir.y * 1.55 };
          if (!wet(map.tileAt(spawn)) || gap(spawn, player) < 1.2 || !clearLine(map, foe.pos, spawn, "water")) continue;
          if (room.foes.some(other => gap(other.pos, spawn) < 0.8)) continue;
          room.foes.push(new Enemy("fry", spawn, 1, undefined, true));
          count++;
        }
        this.volley(room, foe);
      } else if (foe.shore === "snap") {
        const facing = Math.cos(angle(foe.pos, player) - foe.aim);
        if (d <= foe.snapReach && facing >= 0.5 && clearLine(map, foe.pos, player))
          this.damage(room, player, foe.pos, foe.rank === 3 ? 2 : 1, shape);
        foe.begin("rush", 0.15);
        return;
      } else if (foe.shore) {
        room.shots.push({ pos: { ...foe.pos }, angle: foe.aim, life: shoreRange / shoreSpeed, speed: shoreSpeed,
          friendly: false, turns: false, element: foe.shore });
      } else if (foe.target) {
        const old = foe.pos;
        foe.pos = this.move(map, old, heading(foe.aim), gap(old, foe.target), body);
        foe.target = undefined;
        if (gap(foe.pos, player) < 1.2) this.damage(room, player, foe.pos, 1, shape);
      } else if (foe.kind === "newt" && !foe.stomp) {
        for (const offset of [-0.4, 0, 0.4]) {
          const dir = heading(foe.aim + offset);
          room.pools.push({ pos: this.move(map, foe.pos, dir, Math.min(5, d), body), radius: 0.87, delay: .55, life: 3.25 });
        }
      } else if (foe.burstRadius) {
        if (d < foe.burstRadius && clearLine(map, player, foe.pos)) this.damage(room, player, foe.pos, boss ? 2 : 1, shape);
        if (foe.kind !== "crab" || foe.title) this.volley(room, foe);
        if (boss && foe.phase === 3) {
          room.pools.push({ pos: { ...player }, radius: 1.55, delay: 0.95, life: 1.36 });
        }
      } else if (foe.kind === "adder" || foe.kind === "moth") {
        this.volley(room, foe);
      } else {
        foe.begin("rush", foe.stats.reach / (boss ? 11 : 8));
        return;
      }
      if (foe.title && !foe.stomp && (foe.kind === "newt" || foe.kind === "heron"))
        this.volley(room, foe);
      foe.begin("recover", foe.stats.rest / speed);
      return;
    }

    const old = foe.pos;
    if (foe.shore === "snap") {
      if (foe.timer <= 0) foe.begin("recover", foe.stats.rest / speed);
      return;
    }
    const amount = dt * (boss ? 11 : 8);
    foe.move(map, heading(foe.aim), amount);
    foe.stride += gap(old, foe.pos);
    const contact = gap(player, foe.pos) < foe.radius + 0.4 && allows(map.tileAt(player), foe.habitat)
      && clearLine(map, player, foe.pos, foe.habitat);
    const wall = gap(old, foe.pos) < amount * 0.9;
    if (contact) this.damage(room, player, foe.pos, boss || foe.rank === 3 ? 2 : 1, shape);
    if (contact || wall || foe.timer <= 0) {
      if (foe.kind === "boar" && foe.rank > 1) this.volley(room, foe);
      if (boss && wall) this.volley(room, foe);
      foe.begin("recover", foe.followUp ? 0.18 : foe.stats.rest / speed);
    }
  }


  private terrain(room: Encounter, player: Point, dt: number, move: Point, shape: Point) {
    const tile = room.map.tileAt(player);
    const speed = wet(tile) && this.hasSkill(moveIndex.skim) ? 3 : tile.speed;
    if (this.dash > 0) {
      const direction = heading(this.dashAngle);
      this.slide = { x: direction.x * 5, y: direction.y * 5 };
      Object.assign(player, this.move(room.map, player, direction, dt * 11, shape));
      if (this.hasSkill(moveIndex.edge)) {
        for (const foe of room.foes) {
          if (gap(foe.pos,player) > foe.radius + 0.58 || this.dashHits.has(foe) || !clearLine(room.map, player, foe.pos)) continue;
          this.hit(room, foe, 1, this.dashAngle, true);
          this.dashHits.add(foe);
        }
      }
    } else {
      const velocity = { x: move.x * speed, y: move.y * speed };
      if (tile.surface === "ice") {
        glide(velocity, this.slide, dt);
      }
      const next = this.move(room.map, player, velocity, dt, shape);
      // Lose momentum into a wall while retaining the component along it.
      if (Math.abs(next.x - player.x - velocity.x * dt) > 1e-6) velocity.x = 0;
      if (Math.abs(next.y - player.y - velocity.y * dt) > 1e-6) velocity.y = 0;
      this.slide = velocity;
      Object.assign(player, next);
    }
    // Frost Ferry sweeps swimmers south between dashes.
    const current = room.map.id === "FERRY" && tile.terrain === "water" && this.dash <= 0
      ? { x: 0, y: 10 } : tile.current;
    if (current) {
      const rapid = Math.abs(current.x) > 3;
      // Apply the undertow even during a dash. Surge lets the goose hold position.
      const flow = rapid && this.hasSkill(moveIndex.surge) ? { x: 0, y: 0 } : current;
      Object.assign(player, this.move(room.map, player, flow, dt, shape));
    }
    if (room.map.tileAt(player).surface === "cinder" && this.dash <= 0) this.burn();
  }

  step(room: Encounter, player: Point, input: Controls, dt: number, footprint: Point) {
    this.wave -= dt;
    this.grace -= dt;
    this.hurt -= dt;
    this.swing -= dt;
    this.cooldown -= dt;
    this.dash -= dt;
    this.dodge -= dt;
    this.pulse -= dt;
    this.quills -= dt;

    this.toast -= dt;
    this.rewardAge += dt;
    room.impacts = room.impacts.filter(effect => (effect.life -= dt) > 0);
    const vector = input.move;
    if (vector.x || vector.y) this.aim = Math.atan2(vector.y, vector.x);
    if (input.dodge && this.hasSkill(moveIndex.dash) && this.dodge <= 0) {
      this.dash = 0.2;
      this.dodge = cooldowns.dodge;
      this.dashAngle = this.aim;
      this.dashHits.clear();
    }
    this.terrain(room, player, dt, vector, footprint);
    if (!this.health) return;
    if (input.honk && this.hasSkill(moveIndex.honk) && this.pulse <= 0) this.honk(room, player);
    if (input.splash && this.hasSkill(moveIndex.splash) && this.wave <= 0) this.splash(room, player);
    if (input.volley && this.hasSkill(moveIndex.volley) && this.quills <= 0) {
      const aim = this.nearest(room, player, 8);
      this.quills = cooldowns.quills;
      for (const turn of [-0.24,0,0.24]) {
        room.shots.push({ pos: { ...player }, angle: aim + turn, friendly: true, turns: false, life: featherLife, speed: featherSpeed });
      }
    }
    if (input.strike && this.cooldown <= 0 && this.dash <= 0) {
      this.strike(room, player);
      this.cooldown = cooldowns.cooldown;
    }
    for (const foe of room.foes) {
      if (foe.hp > 0 && this.health && !this.won) this.enemyStep(room, foe, player, dt, footprint);
    }
    room.pools = room.pools.filter(zone => {
      zone.delay -= dt;
      zone.life -= dt;
      if (zone.delay <= 0 && gap(zone.pos, player) < zone.radius) this.damage(room, player, zone.pos, 1, footprint);
      return zone.life > 0;
    });
    const reflected = new Set<Enemy>();
    room.shots = room.shots.filter(shot => {
      shot.life -= dt;
      if (shot.life <= 0 || !this.health || this.won) return false;
      if (shot.turns) {
        const delta = angle(shot.pos, player) - shot.angle;
        shot.angle += Math.sin(delta) * dt * 1.8;
      }
      const dir = heading(shot.angle);
      shot.pos.x += dir.x * dt * shot.speed;
      shot.pos.y += dir.y * dt * shot.speed;
      if (room.map.blocksPoint(shot.pos)) return false;
      if (shot.friendly) {
        const target = room.foes.find(f => f.hp > 0 && gap(f.pos, shot.pos) < f.radius + 0.18);
        if (!target) return true;
        if (!reflected.has(target)) this.hit(room, target, 2, shot.angle, true);
        reflected.add(target);
      } else {
        if (gap(player, shot.pos) > 0.43 || this.dash > 0) return true;
        this.damage(room, player, shot.pos, 1, footprint);
      }
      return false;
    });
    room.foes = room.foes.filter(foe => foe.hp > 0);
    this.collect(room, player, input.honk);
    room.drops = room.drops.filter(drop => {
      if (gap(player, drop) > 0.7 || this.health >= this.maxHealth) return true;
      this.health++;
      return false;
    });
  }
}
