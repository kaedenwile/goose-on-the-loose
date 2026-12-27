import { UNIT } from "./const.ts";
import { doPhysics } from "./physics.ts";
import { GameMap } from "./map.ts";

export class Dude {

  dudeType: number;
  private stride = 0;
  private moving = false;
  position: {x: number, y: number};
  action?: {
    fleeing: boolean;
    direction: number;
    speed: number;
    cooldown: number;
  } = undefined;

  constructor(dudeType: 0 | 1, position: {x: number, y: number}) {
    this.dudeType = dudeType;
    this.position = position;
  }

  flee(goosePosition: {x: number, y: number}) {
    this.action = {
      fleeing: true,
      direction: Math.atan2(this.position.y + 0.5 - goosePosition.y, this.position.x + 0.5 - goosePosition.x),
      speed: 2,
      cooldown: 2,
    }
  }

  step(gameMap: GameMap, dt: number) {
    if (!this.action || this.action.cooldown < 0) {
      this.action = {
        fleeing: false,
        direction: 2 * Math.PI * Math.random(),
        speed: (Math.random() > 0.75) ? 0 : 0.6 * Math.random(),
        cooldown: 0.5 + 2 * Math.random(),
      }
    }

    this.action.cooldown -= dt;

    const newPos = doPhysics(gameMap, dt, {
      x: this.position.x + 0.5,
      y: this.position.y + 0.5
    }, {
      x: this.action.speed * Math.cos(this.action.direction),
      y: this.action.speed * Math.sin(this.action.direction),
    }, undefined, "land")
    const distance = Math.hypot(newPos.x - this.position.x - 0.5, newPos.y - this.position.y - 0.5);
    this.stride += distance;
    this.moving = distance > 0.0001;
    this.position.x = newPos.x - 0.5;
    this.position.y = newPos.y - 0.5;
  }

  draw(ctx: CanvasRenderingContext2D, offset: {x: number, y: number}) {
    const run = this.action?.fleeing;
    const step = this.moving ? Math.sin(this.stride * 8) : 0;
    const bounce = Math.round(Math.abs(step) * (run ? 7 : 3));
    const dx = Math.round(offset.x + (this.position.x + 0.5) * UNIT);
    const dy = Math.round(offset.y + (this.position.y + 1) * UNIT + 4);
    const startle = run ? Math.max(0, this.action!.cooldown - 1.7) : 0;
    ctx.save();
    ctx.translate(dx, dy - Math.round(18 * Math.sin(startle * Math.PI / 0.3)));
    if (Math.cos(this.action?.direction ?? 0) < 0) ctx.scale(-1, 1);
    if (run) ctx.rotate(0.12 + step * 0.04);

    if (this.action?.fleeing) {
      ctx.drawImage(document.getElementById("egads")! as HTMLImageElement,
        0,
        0,
        64,
        64,
        -UNIT / 2,
        -3 * UNIT - bounce,
        UNIT,
        UNIT,
      );
    }

    const image = document.getElementById("dude") as HTMLImageElement;
    const top = this.dudeType * 256;
    // Split the source at the trouser seam so each foot can lift independently.
    ctx.drawImage(image, 0, top, 256, 192, -UNIT, -2 * UNIT - bounce, 2 * UNIT, 96);
    for (const side of [-1, 1]) {
      const lift = Math.round(Math.max(0, side * step) * (run ? 10 : 5));
      const swing = Math.round(side * step * (run ? 9 : 4));
      ctx.drawImage(image, side < 0 ? 0 : 128, top + 192, 128, 64,
        (side < 0 ? -UNIT : 0) + swing, -32 - bounce, UNIT, 32 + bounce - lift);
    }
    ctx.restore();
  }
}
