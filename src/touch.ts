import { drawGrid, notice, objective } from "./field-guide.ts";
import { atlas } from "./scenery.ts";
import { frames } from "./park.ts";
import { locations, abilities } from "./world.ts";
import { cooldowns, type Combat, type Encounter } from "./combat.ts";
import type { Point } from "./map.ts";

const root = document.querySelector<HTMLElement>("#touch")!;
const element = (id: string) => document.getElementById(id)!;
const stick = element("stick"), knob = element("knob");
const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-action]")];
const timers: Record<string, keyof typeof cooldowns> = {
  Space: "cooldown", ShiftLeft: "dodge", KeyE: "pulse", KeyQ: "quills",
};
const active = new Map<number, string>();
const move = { x: 0, y: 0 };
let enabled = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;

function paint(canvas: HTMLCanvasElement, sprite: keyof typeof frames) {
  const [x,y,w,h] = frames[sprite];
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(atlas, x, y, w, h, 0, 0, w, h);
}

function reset() {
  active.clear();
  move.x = move.y = 0;
  knob.style.transform = "";
  for (const button of buttons) button.classList.remove("held");
}

function steer(event: PointerEvent) {
  if (active.get(event.pointerId) !== "stick") return;
  const box = stick.getBoundingClientRect();
  const dx = event.clientX - box.left - box.width / 2;
  const dy = event.clientY - box.top - box.height / 2;
  const distance = Math.hypot(dx, dy);
  const radius = box.width * .32;
  const scale = Math.min(1, radius / (distance || 1));
  knob.style.transform = "translate(" + dx * scale + "px," + dy * scale + "px)";
  const speed = Math.min(1, Math.max(0, (distance - 6) / (radius * .65)));
  move.x = speed * dx / (distance || 1);
  move.y = speed * dy / (distance || 1);
}

function bind(pressed: Set<string>, resize: () => void) {
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>("[data-art]")) {
    paint(canvas, canvas.dataset.art as keyof typeof frames);
  }
  // Hybrid devices can switch to touch after the game has loaded.
  window.addEventListener("pointerdown", event => {
    if (enabled || event.pointerType !== "touch") return;
    enabled = true;
    resize();
  }, true);
  root.addEventListener("contextmenu", event => event.preventDefault());
  for (const button of root.querySelectorAll<HTMLButtonElement>("[data-key]")) {
    button.addEventListener("click", () => pressed.add(button.dataset.key!));
  }
  for (const control of [stick, ...buttons]) {
    control.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      const key = control.dataset.action ?? "stick";
      if (key === "stick" && moving()) return;
      event.preventDefault();
      control.setPointerCapture(event.pointerId);
      active.set(event.pointerId, key);
      if (key === "stick") steer(event);
      else {
        pressed.add(key);
        control.classList.add("held");
      }
    });
    const release = (event: PointerEvent) => {
      const key = active.get(event.pointerId);
      if (!key) return;
      active.delete(event.pointerId);
      if (key === "stick") {
        move.x = move.y = 0;
        knob.style.transform = "";
      } else if (!held(key)) control.classList.remove("held");
    };
    control.addEventListener("pointerup", release);
    control.addEventListener("pointercancel", release);
    control.addEventListener("lostpointercapture", release);
  }
  stick.addEventListener("pointermove", steer);
}

function held(key: string) {
  for (const action of active.values()) if (action === key) return true;
  return false;
}
function moving() { return held("stick"); }

function display(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

function show(screen: string, saved: boolean, fight: Combat, id: string, rooms: Record<string, Encounter>,
              visited: Set<string>, player: Point) {
  const room = rooms[id];
  if (root.dataset.screen !== screen) {
    reset();
    root.hidden = false;
    root.dataset.screen = screen;
    for (const child of root.querySelectorAll("section")) child.hidden = child.id !== screen;
    if (screen === "intro") {
      display(element("play"), saved ? "Continue" : "Take flight");
      element("fresh").hidden = !saved;
    } else if (screen === "guide") {
      const chart = element("chart") as HTMLCanvasElement;
      chart.width = 720;
      chart.height = 568;
      const ctx = chart.getContext("2d")!;
      ctx.translate(542, 258);
      ctx.textBaseline = "middle";
      drawGrid(ctx, id, rooms, visited, player, fight, true);
      display(element("goal"), objective(fight));
      display(element("progress"), fight.cleared + " areas cleared  ·  " + fight.rivers + "/4 spillways");
      element("skills").replaceChildren(...abilities.map(a => {
        const item = document.createElement("div");
        const ready = fight.cleared >= a.at;
        item.classList.toggle("ready",ready);
        item.textContent = (ready ? "✓ " : a.at + "  ") + a.name + " · " + a.summary.replace("Q ", "");
        return item;
      }));
    } else if (screen === "result") {
      const river = fight.outcome === "river";
      element("result").querySelector("canvas")!.hidden = !fight.won;
      display(root.querySelector("h2")!, fight.won ? (river ? "The channels run again" : "The dam gives way") : "Defeated");
      display(root.querySelector("#result p")!, fight.won ?
        "By dawn, the first brood is afloat at Goose Pond. " + fight.kills + " defeated · " + visited.size + "/20 visited" :
        locations[id]);
      display(root.querySelector("#result button")!, fight.won ? "Begin again" : "Retry at the gate");
    }
  }
  if (screen !== "playfield") return;
  const hearts = element("hearts");
  if (hearts.childElementCount !== fight.maxHealth) {
    delete hearts.dataset.hp;
    hearts.replaceChildren(...Array.from({length: fight.maxHealth}, () => {
      const icon = document.createElement("canvas");
      paint(icon, "life");
      return icon;
    }));
  }
  if (hearts.dataset.hp !== String(fight.health)) {
    hearts.dataset.hp = String(fight.health);
    Array.from(hearts.children).forEach((heart, i) => heart.classList.toggle("lost", i >= fight.health));
  }
  display(element("place"), locations[id]);
  const message = notice(fight, room, player).replace("Q fires", "Volley fires");
  display(element("notice"), message || (fight.reward > 0 ? "Area clear" : ""));
  const boss = room.foes.find(enemy => enemy.kind === "boss");
  const bar = element("boar");
  if (bar.hidden !== !boss) bar.hidden = !boss;
  if (boss) {
    const meter = bar.querySelector("meter")!;
    const ratio = boss.hp / boss.stats.hp;
    if (meter.value !== ratio) meter.value = ratio;
  }
  for (const button of buttons) {
    const action = button.dataset.action!;
    const locked = action === "KeyQ" && fight.cleared < 6;
    if (button.hidden !== locked) button.hidden = locked;
    const timer = timers[action];
    const remaining = Math.max(0, Math.ceil(100 * fight[timer] / cooldowns[timer])) + "%";
    if (button.style.getPropertyValue("--remaining") !== remaining) button.style.setProperty("--remaining", remaining);
  }
}

export const mobile = { get enabled() { return enabled; }, bind, reset, move, moving, held, show };
