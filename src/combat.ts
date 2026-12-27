import { required, abilities, spillways } from "./world.ts";
import { GameMap, type Point, type Species } from "./map.ts";
import { doPhysics } from "./physics.ts";

export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
export const heading = (a: number) => ({ x: Math.cos(a), y: Math.sin(a) });

const kinds = {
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
  boss:     { hp: 48, speed: 2.4, range: 8, wind: .85, reach: 8, rest: 1.12 },
};

type Projectile = { pos: Point; angle: number; friendly: boolean; life: number; speed: number; turns: boolean };
type Impact = { pos: Point; life: number; red: boolean };
export type Hazard = { pos: Point; radius: number; delay: number; life: number };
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
  attacks = 0;
  stomp = false;
  followUp = 0;
  phase = 1;
  target?: Point;
  constructor(readonly kind: Species, readonly spawn: Point, readonly rank = 1) {
    this.pos = { ...spawn };
    const base = kinds[kind];
    this.stats = {
      ...base, hp: base.hp + (rank - 1) * (kind === "boar" ? 2 : 1),
      speed: base.speed * (1 + 0.1 * (rank - 1)),
      wind: base.wind * (1 - 0.08 * (rank - 1)),
    };
    this.hp = this.stats.hp;
  }

  get radius() {
    if (this.kind === "boss") return 0.85;
    if (this.kind === "boar" || this.kind === "tortoise") return 0.5;
    return 0.32;
  }

  get furious() {
    return this.phase > 1;
  }

  get flying() {
    return this.kind === "hawk" || this.kind === "moth";
  }

  get burstRadius() {
    if (this.kind === "crab") return 1.55;
    if (this.kind === "tortoise") return 2.1;
    return this.stomp ? 2.45 : 0;
  }

  begin(mode: Enemy["mode"], seconds: number) {
    this.mode = mode;
    this.timer = seconds;
  }
}


function clearLine(map: GameMap, a: Point, b: Point) {
  const steps = Math.ceil(gap(a, b) * 6);
  for (let i = 1; i < steps; i++) {
    if (map.tileAt({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps }).barrier) return false;
  }
  return true;
}

// All pursuers share a single breadth-first tree rooted at the goose.
function routes(map: GameMap, player: Point) {
  const queue = [{ x: Math.floor(player.x) + 0.5, y: Math.floor(player.y) + 0.5 }];
  // Terrain tiles are shared, so index the tree by location, not by tile.
  const path = new Map<string, Point>();
  path.set(queue[0].x + "," + queue[0].y, queue[0]);
  for (const pos of queue) {
    for (const [dx, dy] of [[1,0],[0,1],[-1,0],[0,-1]]) {
      const cell = { x: pos.x + dx, y: pos.y + dy };
      const id = cell.x + "," + cell.y;
      if (path.has(id) || map.tileAt(cell).barrier) continue;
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
  private paths = new Map<string, Point>();
  private goal = "";

  constructor(readonly map: GameMap) {
    const band = required(map.id);
    this.foes = map.enemies.map((e, index) => {
      const familiar = ["fox", "adder", "boar"].includes(e.kind);
      const rank = !familiar ? 1 : band >= 6 ? 3 : band >= 4 || (band === 2 && index % 2 === 0) ? 2 : 1;
      return new Enemy(e.kind, e.pos, rank);
    });
  }

  approach(enemy: Enemy, player: Point) {
    const target = Math.floor(player.x) + "," + Math.floor(player.y);
    if (this.goal !== target) {
      this.goal = target;
      this.paths = routes(this.map, player);
    }
    const pos = enemy.pos;
    return this.paths.get((Math.floor(pos.x) + 0.5) + "," + (Math.floor(pos.y) + 0.5)) ?? player;
  }

  reset() {
    if (this.foes.some(f => f.kind === "boss")) {
      // Phase reinforcements belong to the attempt, not the next retry.
      this.foes = this.foes.filter(f => f.kind === "boss");
    }
    this.foes = this.foes.map(e => new Enemy(e.kind, e.spawn, e.rank));
    this.pools = [];
    this.shots = [];
    this.impacts = [];
  }
}

export type Controls = { move: Point; strike: boolean; honk: boolean; dodge: boolean; volley?: boolean };
export const cooldowns = { pulse: 3.2, dodge: 0.82, quills: 2.4, cooldown: 0.34 };

export class Combat {
  health = 6;
  maxHealth = 6;
  kills = 0;
  readonly victories = new Set<string>();
  outcome: "summit" | "river" | "" = "";
  hurt = 0;
  grace = 1;
  dodge = 0;
  dash = 0;
  swing = 0;
  cooldown = 0;
  pulse = 0;
  quills = 0;
  aim = Math.PI;
  slash = 0;
  dashAngle = 0;
  combo = 1;
  freeze = 0;
  reward = 0;
  message = "";
  toast = 0;
  private slide = { x: 0, y: 0 };
  private dashHits = new Set<Enemy>();

  get won() { return this.outcome !== ""; }
  get cleared() { return this.victories.size; }
  get rivers() { return Object.keys(spillways).filter(id => this.victories.has(id)).length; }

  announce(message: string, seconds = 3) {
    this.message = message;
    this.toast = seconds;
  }

  enter() {
    this.grace = 1;
    this.freeze = this.cooldown = this.toast = this.quills = 0;
    this.hurt = this.dash = this.dodge = this.swing = this.pulse = this.reward = 0;
    this.slide = { x: 0, y: 0 };
  }

  private move(map: GameMap, pos: Point, dir: Point, amount: number, shape: Point) {
    return doPhysics(map, amount / map.tileAt(pos).speed, pos, dir, shape);
  }

  private hit(room: Encounter, foe: Enemy, damage: number, dir: number, pierce = false) {
    if (foe.hp <= 0 || this.won || !this.health) return;
    // A tortoise turns its shell into the blow. Honk to expose it or flank it.
    if (!pierce && foe.kind === "tortoise" && foe.mode !== "recover" && Math.cos(dir - foe.aim) < -0.25) {
      room.impacts.push({ pos: { ...foe.pos }, life: 0.18, red: false });
      if (this.toast <= 0) this.announce("Shell facing you · honk or strike from behind", 1.7);
      return;
    }
    if (foe.kind === "boss" && foe.mode === "rush" && !pierce) return;
    foe.hp -= damage;
    foe.flash = 0.14;
    this.freeze = 0.044;
    room.impacts.push({ pos: { ...foe.pos }, life: 0.24, red: false });
    if (foe.kind !== "boss") {
      foe.pos = this.move(room.map, foe.pos, heading(dir), 0.24, body);
      if (foe.kind === "fox" && foe.rank === 1) foe.begin("recover", 0.24);
    }
    if (foe.hp > 0) return;
    this.kills++;
    if (foe.kind === "boss" && this.health) this.outcome = "summit";
    if (this.kills % 3 === 0) room.drops.push({ ...foe.pos });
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
    this.slash = this.nearest(room, player, 1.38);
    this.combo *= -1;
    this.swing = 0.21;
    for (const foe of room.foes) {
      if (gap(player, foe.pos) > 1.38 + foe.radius) continue;
      const dir = angle(player, foe.pos);
      if (Math.cos(dir - this.slash) > -0.14 && clearLine(room.map, player, foe.pos))
        this.hit(room, foe, 1, dir);
    }
  }

  private honk(room: Encounter, player: Point) {
    this.pulse = cooldowns.pulse;
    for (const foe of room.foes) {
      if (gap(player, foe.pos) > 3.1 || !clearLine(room.map, player, foe.pos) || foe.kind === "boss") continue;
      foe.begin("recover", foe.rank > 1 ? 0.85 : 1.3);
      foe.followUp = 0;
      foe.pos = this.move(room.map, foe.pos, heading(angle(player, foe.pos)), 0.6, body);
    }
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
      if (!foe.stomp && (foe.kind === "wolf" || (foe.kind === "fox" && foe.rank > 1)
          || (boss && foe.phase > 1))) foe.followUp = 1;
    }
    foe.aim = angle(foe.pos, player);
    if (foe.kind === "hawk") foe.target = { ...player };
    foe.begin("wind", chain ? 0.38 : foe.stats.wind / (foe.furious ? 1.2 : 1));
  }

  private volley(room: Encounter, foe: Enemy) {
    const radial = foe.stomp || foe.kind === "tortoise";
    const count = foe.stomp ? 8 + foe.phase * 3 : foe.kind === "adder" ? foe.rank * 2 - 1 :
      foe.kind === "moth" ? 3 : foe.kind === "tortoise" ? 6 : 1;
    for (let i = 0; i < count; i++) {
      const offset = radial ? i * Math.PI * 2 / count : (i - (count - 1) / 2) * 0.24;
      room.shots.push({ pos: { ...foe.pos }, angle: foe.aim + offset, life: 2.7,
        speed: foe.kind === "moth" ? 2.75 : 5, friendly: false, turns: foe.kind === "moth" });
    }
  }

  private enemyStep(room: Encounter, foe: Enemy, player: Point, dt: number, shape: Point) {
    const map = room.map;
    const d = gap(foe.pos, player);
    const boss = foe.kind === "boss";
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
      if (d > (boss ? 22 : 8.5 + foe.rank / 2)) return;
      const visible = clearLine(map, foe.pos, player);
      foe.aim = angle(foe.pos, player);
      if (visible && d < foe.stats.range) {
        this.wind(foe, player);
      } else {
        const goal = visible ? player : room.approach(foe, player);
        const dir = heading(angle(foe.pos, goal));
        // Minks keep their speed in water. Crabs approach sideways.
        const lateral = foe.kind === "crab" && visible ? Math.sin(foe.stride * 1.5 + 0.6) * 0.74 : 0;
        const direction = lateral ? heading(foe.aim + lateral) : dir;
        const old = foe.pos;
        const pace = foe.stats.speed * (foe.furious ? 1.25 : 1) * dt;
        const slow = map.tileAt(old).terrain === "water" && !foe.flying && foe.kind !== "mink";
        foe.pos = this.move(map, old, direction, slow ? pace * 0.52 : pace, body);
        foe.stride += gap(old, foe.pos);
      }
      return;
    }
    if (foe.mode === "wind") {
      if (foe.timer > 0) return;
      if (foe.target) {
        const old = foe.pos;
        foe.pos = this.move(map, old, heading(foe.aim), gap(old, foe.target), body);
        foe.target = undefined;
        if (gap(foe.pos, player) < 1.2) this.damage(room, player, foe.pos, 1, shape);
      } else if (foe.kind === "newt") {
        for (const offset of [-0.4, 0, 0.4]) {
          const dir = heading(foe.aim + offset);
          room.pools.push({ pos: this.move(map, foe.pos, dir, Math.min(5, d), body), radius: 0.87, delay: .55, life: 3.25 });
        }
      } else if (foe.burstRadius) {
        if (d < foe.burstRadius && clearLine(map, player, foe.pos)) this.damage(room, player, foe.pos, boss ? 2 : 1, shape);
        if (foe.kind !== "crab") this.volley(room, foe);
        if (boss && foe.phase === 3) {
          room.pools.push({ pos: { ...player }, radius: 1.55, delay: 0.95, life: 1.36 });
        }
      } else if (foe.kind === "adder" || foe.kind === "moth") {
        this.volley(room, foe);
      } else {
        foe.begin("rush", foe.stats.reach / (boss ? 11 : 8));
        return;
      }
      foe.begin("recover", foe.stats.rest / speed);
      return;
    }

    const old = foe.pos;
    const amount = dt * (boss ? 11 : 8);
    foe.pos = this.move(map, old, heading(foe.aim), amount, body);
    foe.stride += gap(old, foe.pos);
    const contact = gap(player, foe.pos) < foe.radius + 0.4 && clearLine(map, player, foe.pos);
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
    const speed = tile.terrain === "water" && this.cleared >= 2 ? 3 : tile.speed;
    if (this.dash > 0) {
      const direction = heading(this.dashAngle);
      this.slide = { x: direction.x * 5, y: direction.y * 5 };
      Object.assign(player, this.move(room.map, player, direction, dt * 11, shape));
      if (this.cleared >= 4) {
        for (const foe of room.foes) {
          if (gap(foe.pos,player) > foe.radius + 0.58 || this.dashHits.has(foe) || !clearLine(room.map, player, foe.pos)) continue;
          this.hit(room, foe, 1, this.dashAngle, true);
          this.dashHits.add(foe);
        }
      }
    } else {
      const velocity = { x: move.x * speed, y: move.y * speed };
      if (tile.surface === "ice") {
        // Limit steering and let a coasting goose glide about 1.5 tiles at walking speed.
        const dx = velocity.x - this.slide.x;
        const dy = velocity.y - this.slide.y;
        const traction = move.x || move.y ? 6 : 3;
        const change = Math.min(1, traction * dt / (Math.hypot(dx, dy) || 1));
        velocity.x = this.slide.x + dx * change;
        velocity.y = this.slide.y + dy * change;
      }
      const next = this.move(room.map, player, velocity, dt, shape);
      // Lose momentum into a wall while retaining the component along it.
      if (Math.abs(next.x - player.x - velocity.x * dt) > 1e-6) velocity.x = 0;
      if (Math.abs(next.y - player.y - velocity.y * dt) > 1e-6) velocity.y = 0;
      this.slide = velocity;
      Object.assign(player, next);
    }
    if (room.map.tileAt(player).surface === "cinder" && this.dash <= 0)
      this.damage(room, player, player, 1, shape);
  }

  step(room: Encounter, player: Point, input: Controls, dt: number, footprint: Point) {
    this.grace -= dt;
    this.hurt -= dt;
    this.swing -= dt;
    this.cooldown -= dt;
    this.dash -= dt;
    this.dodge -= dt;
    this.pulse -= dt;
    this.quills -= dt;
    this.reward -= dt;
    this.toast -= dt;
    room.impacts = room.impacts.filter(effect => (effect.life -= dt) > 0);
    const vector = input.move;
    if (vector.x || vector.y) this.aim = Math.atan2(vector.y, vector.x);
    if (input.dodge && this.dodge <= 0) {
      this.dash = 0.2;
      this.dodge = cooldowns.dodge;
      this.dashAngle = this.aim;
      this.dashHits.clear();
    }
    this.terrain(room, player, dt, vector, footprint);
    if (!this.health) return;
    if (input.honk && this.pulse <= 0) this.honk(room, player);
    if (input.volley && this.cleared >= 6 && this.quills <= 0) {
      const aim = this.nearest(room, player, 8);
      this.quills = cooldowns.quills;
      for (const turn of [-0.24,0,0.24]) {
        room.shots.push({ pos: { ...player }, angle: aim + turn, friendly: true, turns: false, life: 1.1, speed: 8 });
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
      if (room.map.tileAt(shot.pos).barrier) return false;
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
    const id = room.map.id;
    if (!room.foes.length && room.map.enemies.length && !this.victories.has(id) && this.health) {
      room.shots = [];
      room.pools = [];
      this.victories.add(id);
      if (this.cleared % 3 === 0) this.maxHealth++;
      this.health = Math.min(this.maxHealth, this.health + 2);
      this.reward = 2;
      const gift = abilities.find(a => a.at === this.cleared);
      if (spillways[id]) {
        const progress = spillways[id] + " open · " + this.rivers + "/4 spillways";
        const news = ["", "The reeds are wet again.", "Water reaches the nesting bank.", "One more channel will fill the pond."];
        const detail = gift ? gift.name + " · " + gift.summary : news[this.rivers];
        this.announce(progress + " · " + detail, 5);
        if (this.rivers === 4 && !this.won) this.outcome = "river";
      } else if (gift) this.announce(gift.name + " · " + gift.effect, 4);
    }
    room.drops = room.drops.filter(drop => {
      if (gap(player, drop) > 0.7 || this.health >= this.maxHealth) return true;
      this.health++;
      return false;
    });
  }
}
