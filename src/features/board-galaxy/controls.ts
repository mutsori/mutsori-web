import { byLikes, type Dot } from "./layout";

type Controls = {
  hit(x: number, y: number, touch: boolean): string | null;
  hover(id: string | null, inside: boolean): void;
  /** 끈 거리(px)와 그때까지 걸린 시간(ms) */
  orbit(dx: number, dy: number, elapsed: number): void;
  zoom(step: number): void;
  select(id: string, open: boolean): void;
  current(): { nodes: Dot[]; active: string | null };
  drag(value: boolean): void;
  draw(): void;
};

export function bindControls(canvas: HTMLCanvasElement, controls: Controls, signal: AbortSignal) {
  const on = <K extends keyof HTMLElementEventMap>(name: K, run: (event: HTMLElementEventMap[K]) => void) =>
    canvas.addEventListener(name, run, { signal });
  const pointers = new Map<number, PointerEvent>();
  let tap: string | null = null, moved = false;
  const span = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
  };
  function hit(e: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    return controls.hit(e.clientX - box.left, e.clientY - box.top, e.pointerType !== "mouse");
  }
  on("pointerdown", (e) => {
    if (e.button || pointers.size >= 2) return;
    pointers.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
    moved = pointers.size > 1;
    tap = moved ? null : hit(e);
    controls.drag(true);
  });
  on("pointerleave", () => controls.hover(null, false));
  on("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (!pointers.size && e.pointerType === "mouse") controls.hover(hit(e), true);
      return;
    }
    if (pointers.size === 2) {
      const before = span();
      pointers.set(e.pointerId, e);
      controls.zoom(span() / before);
      return;
    }
    const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    tap = null;
    // 손가락을 세로로 밀기 시작하면 페이지가 스크롤된다. 가로로 시작한 뒤에는 어느 쪽으로든 돈다.
    if (!moved && e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
    moved = true;
    pointers.set(e.pointerId, e);
    controls.orbit(dx, dy, Math.max(8, e.timeStamp - prev.timeStamp));
  });
  function release(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) return;
    controls.drag(false);
    if (e.type !== "pointerup") tap = null;
  }
  on("pointerup", release);
  on("pointercancel", release);
  on("lostpointercapture", release);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    controls.zoom(Math.exp(-Math.sign(e.deltaY) * Math.min(0.24, Math.abs(e.deltaY) * (e.deltaMode ? 0.04 : 0.002))));
  }, { signal, passive: false });
  // 손을 뗄 때 열면 뒤따르는 클릭이 새로 뜬 창의 바깥을 눌러 바로 닫는다. 그래서 클릭에서 연다.
  on("click", (e) => {
    const id = e.detail ? tap : controls.current().active;
    tap = null;
    if (id) controls.select(id, true);
  });
  on("keydown", (e) => {
    const { active, nodes } = controls.current();
    const order = byLikes(nodes), i = order.findIndex((p) => p.id === active);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (active) controls.select(active, true);
      return;
    }
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -i, End: order.length - 1 - i } as Record<string, number>)[e.key];
    if (step === undefined || !order.length) return;
    e.preventDefault();
    controls.select(order[(Math.max(0, i) + step + order.length) % order.length].id, false);
  });
  on("focus", controls.draw);
  on("blur", controls.draw);
}
