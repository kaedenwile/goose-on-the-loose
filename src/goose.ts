import { frames } from "./park.ts";
import { UNIT } from "./const.ts";

export enum GooseDirection {
  Left,
  Right
}

export enum GooseState {
  Standing,
  Walking,
  HonkingStart,
  Honking,
  HonkingEnd,
}
export const framesByState = {
  [GooseState.Standing]: [0],
  [GooseState.Walking]: [1,1,2,2,3,3,4,4,5,5,6,6,7,7],
  [GooseState.HonkingStart]: [8, 9, 9],
  [GooseState.Honking]: [9],
  [GooseState.HonkingEnd]: [8, 8],
}
export const FPS = 75;

export class Goose {
  readonly footprint = { x: 0.30, y: 0.21 };

  state: GooseState = GooseState.Standing;
  stateStart: number = 0;

  facing: GooseDirection = GooseDirection.Left;

  setState(state: GooseState, timestamp: DOMHighResTimeStamp, override = false) {
    if (!override && this.state === state) return;

    this.state = state;
    this.stateStart = timestamp;
  }

  draw(ctx: CanvasRenderingContext2D, timestamp: number, swimming: boolean, atlas: HTMLImageElement) {
    const poses = framesByState[this.state];
    const pose = poses[Math.floor((timestamp - this.stateStart) / FPS) % poses.length];
    const paddling = swimming && this.state === GooseState.Walking;
    const beat = Math.floor(timestamp / (paddling ? 125 : 220)) % 8;
    const bob = swimming ? [0, 0, 1, 2, 2, 1, 0, 0][beat] : 0;
    // Keep the honk poses while afloat. Only the walking cycle has visible strides.
    const frame = paddling ? 0 : pose;
    const size = UNIT + 8;
    const height = swimming ? 44 + bob : size;

    ctx.save();
    ctx.translate(Math.round(ctx.canvas.width / 2), Math.round(ctx.canvas.height / 2));
    if (this.facing === GooseDirection.Right) ctx.scale(-1, 1);
    ctx.drawImage(document.getElementById("goose") as HTMLImageElement,
      128 * (frame % 2), 128 * Math.floor(frame / 2), 128, height * 128 / size,
      -size / 2, swimming ? 9 - height : 16 - size * 7 / 8, size, height);

    if (swimming) {
      const ripple = paddling ? strokes[beat] : ripples[beat % 4];
      const [u, v, w, h] = ripple;
      ctx.drawImage(atlas, u, v, w, h, -42, 0, 84, 24);
    }
    ctx.restore();
  }
}

const strokes = [frames.stroke0, frames.stroke1, frames.stroke2, frames.stroke3,
  frames.stroke4, frames.stroke5, frames.stroke6, frames.stroke7];
const ripples = [frames.ripple0, frames.ripple1, frames.ripple2, frames.ripple3];
