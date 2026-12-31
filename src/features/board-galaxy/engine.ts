import { WebGLRenderer } from "three";
import type { GraphNode } from "@/entities/board";
import { frameBudget } from "./quality";
import { bindControls } from "./controls";
import type { Meaning } from "./layout";
import { initialPitch, initialYaw, universe } from "./universe";

export type Mode = "galaxy" | "tags";
export type Engine = {
  setData(nodes: GraphNode[], colored: string[], meaning?: Meaning): void;
  setMode(mode: Mode): void;
  setActive(id: string | null): void;
  setLocked(locked: boolean): void;
  zoomBy(step: number): void;
  reset(): void;
  destroy(): void;
};
type Callbacks = { onActive(id: string): void; onOpen(id: string): void; unavailable(value: boolean): void; ready(): void };

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));
const smooth = (x: number) => x * x * (3 - 2 * x);

export function createGalaxy(canvas: HTMLCanvasElement, overlay: HTMLElement, callbacks: Callbacks): Engine | null {
  const context = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!context) {
    callbacks.unavailable(true);
    return null;
  }
  const renderer = new WebGLRenderer({ canvas, context });
  const space = universe(canvas, overlay, renderer);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController(), { signal } = events;
  let nodes: GraphNode[] = [], colored: string[] = [], meaning: Meaning | undefined, active: string | null = null;
  let anchor: string | null = null;
  let locked = false, over = false, aiming = false, drag = false, visible = false, lost = false;
  let mode: Mode = "galaxy", yaw = initialYaw, pitch = initialPitch, velocity = 0, tilt = 0;
  let desiredZoom = 1, zoom = 0.73, focus = 0, desiredFocus = 0;
  let tags = 0, change = 1, time = 0, last = 0, raf = 0;
  const budget = frameBudget();
  let shown = false;
  function request() {
    if (!raf && visible && !lost && !document.hidden && !signal.aborted) raf = requestAnimationFrame(draw);
  }
  function visibility() {
    cancelAnimationFrame(raf);
    raf = last = 0;
    budget.reset();
    request();
  }
  function draw(now: number) {
    raf = 0;
    const still = motion.matches;
    const paused = drag || aiming || canvas.matches(":focus-visible");
    const moving = change < 1 || tags !== Number(mode === "tags") || zoom !== desiredZoom || focus !== desiredFocus || drag || velocity || tilt;
    const delta = last ? now - last : 0;
    if (delta && delta < (moving ? 14 : 30) && !still && !paused) return request();
    if (!still && !paused && delta) space.quality(budget.sample(delta));
    last = now;
    const dt = Math.min(delta || 16, 64) / 1000;
    if (still || (paused && !drag)) velocity = tilt = 0;
    if (!still && !paused) {
      time += dt * (over ? 0.26 : 1);
      yaw += (Math.PI * 2 / 110 * (over ? 0.26 : 1) + velocity) * dt;
      velocity *= Math.exp(-5.4 * dt);
      if (Math.abs(velocity) < 0.01) velocity = 0;
      pitch += tilt * dt;
      tilt *= Math.exp(-5.4 * dt);
      if (Math.abs(tilt) < 0.01) tilt = 0;
    }
    const ease = (value: number, end: number) =>
      still || Math.abs(value - end) < 0.001 ? end : end + (value - end) * Math.exp(-6 * dt);
    zoom = drag ? desiredZoom : ease(zoom, desiredZoom);
    focus = drag ? desiredFocus : ease(focus, desiredFocus);
    tags = still ? Number(mode === "tags") : clamp(tags + (mode === "tags" ? 1 : -1) * dt / 0.86, 0, 1);
    change = still ? 1 : Math.min(1, change + dt / 0.62);
    space.draw({
      yaw, pitch, zoom, active, anchor, time, focus, change: smooth(change), tags: smooth(tags),
      title: aiming || locked || canvas.matches(":focus-visible"),
    });
    if (!shown && nodes.length) { shown = true; callbacks.ready(); }
    if (!still && (!paused || (moving && !drag))) request();
    else { last = 0; budget.reset(); }
  }
  function reset() {
    velocity = tilt = desiredFocus = 0;
    yaw = initialYaw;
    pitch = initialPitch;
    desiredZoom = 1;
    request();
  }
  function zoomBy(step: number) {
    anchor = active;
    desiredZoom = clamp(desiredZoom * step, 0.75, 4);
    desiredFocus = clamp(1 - 1 / desiredZoom, 0, 0.8);
    request();
  }
  function approach() {
    anchor = active;
    desiredZoom = 1.26;
    desiredFocus = 0.62;
    velocity = tilt = 0;
    request();
  }
  bindControls(canvas, {
    hit: space.hit,
    current: () => ({ nodes, active }),
    draw: request,
    zoom: zoomBy,
    drag(value) {
      drag = value;
      aiming = false;
      if (value) velocity = tilt = 0;
      request();
    },
    orbit(dx, dy, elapsed) {
      // 어느 쪽으로든 그래프 한 폭만큼 끌면 정확히 한 바퀴다. 끝이 없다.
      const turn = Math.PI * 2 / canvas.clientWidth;
      // 뒤집어 본 동안에도 끄는 쪽으로 돌게 가로 방향을 바꾼다.
      const side = Math.cos(pitch) < 0 ? 1 : -1;
      yaw += side * dx * turn;
      pitch += dy * turn;
      velocity = clamp(side * dx / elapsed * 6, -4.5, 4.5);
      tilt = clamp(dy / elapsed * 6, -4.5, 4.5);
      request();
    },
    hover(id, inside) {
      over = inside;
      aiming = Boolean(id);
      canvas.style.cursor = id ? "pointer" : "grab";
      if (id) velocity = tilt = 0;
      if (id && id !== active && !locked) {
        active = id;
        callbacks.onActive(id);
      }
      request();
    },
    select(id, open) {
      if (!nodes.some((n) => n.id === id)) return;
      active = id;
      callbacks.onActive(id);
      approach();
      if (open) callbacks.onOpen(id);
    },
  }, signal);
  let short = canvas.clientHeight < 300;
  space.resize();
  const size = new ResizeObserver(() => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    space.resize();
    if (nodes.length && short !== (canvas.clientHeight < 300)) space.setData(nodes, colored, meaning);
    short = canvas.clientHeight < 300;
    change = 1;
    request();
  });
  size.observe(canvas);
  const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visibility(); });
  watch.observe(canvas);
  document.addEventListener("visibilitychange", visibility, { signal });
  motion.addEventListener("change", visibility, { signal });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    callbacks.unavailable(true);
    visibility();
  }, { signal });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    callbacks.unavailable(false);
    space.resize();
    visibility();
  }, { signal });
  return {
    setData(data, tags, near) {
      change = nodes.length ? 0 : 1;
      nodes = data;
      colored = tags;
      meaning = near;
      space.setData(nodes, colored, meaning);
      request();
    },
    setMode(next) {
      if (mode === next) return;
      mode = next;
      desiredZoom = 1;
      desiredFocus = velocity = tilt = 0;
      request();
    },
    setActive(id) {
      if (id === active) return;
      active = id;
      if (locked || zoom > 1.4) approach();
      request();
    },
    setLocked(value) {
      if (locked === value) return;
      locked = value;
      if (value) approach();
      else { desiredZoom = 1; desiredFocus = 0; }
      request();
    },
    zoomBy, reset,
    destroy() {
      events.abort();
      cancelAnimationFrame(raf);
      size.disconnect();
      watch.disconnect();
      space.dispose();
      renderer.dispose();
      // Strict Mode는 연결된 같은 캔버스에서 효과를 즉시 다시 시작한다.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
