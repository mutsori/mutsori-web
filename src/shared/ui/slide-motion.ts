import { ribbon, rubber, slideAt, spring, step, unit } from "@/shared/lib/slide";

export type Phase = "idle" | "pending" | "done";

export function slideMotion(root: HTMLElement, initial: Phase) {
  const get = (key: string) => root.querySelector<HTMLElement>(`[data-${key}]`)!;
  const track = get("track"), fill = get("fill"), knob = get("knob"), disc = get("disc");
  const arrow = get("arrow"), spin = get("spin"), sending = get("sending"), sent = get("sent");
  const label = get("label"), covered = get("covered");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let phase = initial, width = root.clientWidth, travel = Math.max(0, width - 56);
  let pressed = false, touched = false, distance = 0, hint = 0;
  let visible = true, frame = 0, last = 0, timer = 0, angle = 0;
  const x = spring(), tail = spring(), press = spring(), wave = spring();
  const fold = spring(), check = spring(), stretch = spring();
  const channels = [x, tail, press, wave, fold, check, stretch];

  function settle() {
    x.x = tail.x = phase === "idle" ? slideAt(distance, travel) : travel;
    fold.x = Number(phase !== "idle");
    check.x = Number(phase === "done");
    press.x = wave.x = stretch.x = 0;
    for (const s of channels) s.v = 0;
  }

  function advance(dt: number) {
    const target = phase === "idle" ? slideAt(distance + hint, travel) : travel;
    step(x, target, pressed ? 65 : 26, pressed ? .91 : .73, dt);
    step(tail, target, 19, .91, dt);
    step(press, Number(pressed), 32, .55, dt);
    step(wave, Number(pressed), 24, .38, dt);
    step(stretch, pressed ? rubber(distance - travel) : 0, 32, .8, dt);
    step(fold, phase !== "idle" && x.x >= travel * .94 ? 1 : 0, 21, .96, dt);
    step(check, phase === "done" && fold.x > .96 ? 1 : 0, 24, .73, dt);
    if (phase !== "idle" && check.x < 1) angle = (angle + 450 * dt) % 360;
  }

  function paint() {
    const f = unit(fold.x), c = unit(check.x);
    const end = travel + stretch.x;
    const rebound = rubber(-x.x * 2);
    const pos = slideAt(x.x, travel) + stretch.x - rebound;
    const left = Math.min(pos, end * f);
    const lag = slideAt(tail.x, travel) + stretch.x;

    const right = Math.max(pos, lag);
    const neck = Math.min(right - left, Math.max(0, pos - lag) / 2);
    const speed = reduce.matches ? 0 : Math.min(.24, Math.abs(x.v) / 4000);
    const radius = 23 + press.x * 1.3 + check.x * 5;
    const opacity = (el: HTMLElement, value: number) => { el.style.opacity = String(unit(value)); };

    track.setAttribute("d", ribbon(left, end, 27.5, pos, wave.x * 2.5 + speed * 4, 67));
    const liquid = ribbon(left + 28, right + 28, 23, right + 28 - neck, -Math.min(5, neck * .23), Math.max(1, neck), 28);
    fill.setAttribute("d", liquid);
    opacity(fill, (right - left) / 8);
    knob.setAttribute("transform", `translate(${pos} 0)`);
    disc.setAttribute("rx", String(radius * (1 + speed)));
    disc.setAttribute("ry", String(radius * (1 - speed * .38)));
    disc.style.fill = `color-mix(in srgb,var(--surface),var(--slide-color,var(--ink)) ${c*100}%)`;
    disc.style.strokeOpacity = String((1-c)*.32);
    const fade = (1 - .62 * unit(pos / Math.max(1, travel))) * (1 - unit(f * 5));
    opacity(label, fade);
    opacity(covered, fade);
    // SVG 그룹의 원점을 글 상자로 옮겨, 돌아오는 꼬리의 둥근 끝까지 같은 윤곽으로 자른다.
    const mask = liquid.replace(/\s+/g, " ");
    covered.style.clipPath = `path("${mask}")`;
    label.style.clipPath = `path(evenodd, "M0 0 H${width} V56 H0 Z ${mask}")`;
    sending.style.transform = `translateX(${left-travel}px)`;
    opacity(sending, unit(f * 2) - c * 2.5);
    opacity(sent, (c - .4) / .6);
    sent.style.transform = `translateX(${(1-c)*8}px)`;
    const rotation = 90 * unit((c - .25) / .55);
    arrow.setAttribute("transform", `rotate(${rotation})`);
    arrow.setAttribute("points", `${-4-2*c},-7 ${2+3*c},${c} ${-4+4*c},7`);
    arrow.style.stroke = c > .45 ? "var(--slide-on,var(--surface))" : "var(--ink)";
    opacity(arrow, 1 - unit(f * 2) + unit((c - .25) * 4));
    opacity(spin, unit(f * 2) * (1 - c * 2));
    spin.setAttribute("transform", `rotate(${angle})`);
  }

  function tick(now: number) {
    frame = 0;
    let remaining = Math.min(.05, Math.max(.001, (now - last) / 1000));
    last = now;
    while (remaining > 0) {
      const dt = Math.min(remaining, 1 / 240);
      advance(dt);
      remaining -= dt;
    }
    paint();
    if (phase === "pending" || channels.some(s => s.v !== 0)) frame = requestAnimationFrame(tick);
    else scheduleHint();
  }

  function scheduleHint() {
    if (timer || touched || phase !== "idle" || reduce.matches) return;
    timer = window.setTimeout(() => {
      hint = 13;
      wake();
      timer = window.setTimeout(() => { timer = hint = 0; wake(); }, 160);
    }, 3600);
  }

  function wake() {
    if (!visible || document.hidden || frame) return;
    if (reduce.matches) { settle(); paint(); return; }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = timer = hint = 0;
  }

  function refresh() { stop(); wake(); }
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); });
  const resize = new ResizeObserver(() => {
    if (width === root.clientWidth) return;
    width = root.clientWidth;
    travel = Math.max(0, width - 56);
    settle();
    paint();
  });
  observer.observe(root);
  resize.observe(root);
  reduce.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  settle();
  paint();
  wake();

  return {
    move(value: number, down: boolean) {
      touched = true;
      clearTimeout(timer);
      hint = 0;
      distance = value;
      pressed = down;
      wake();
    },
    change(next: Phase, animate = true) {
      if (phase === next) return;
      phase = next;
      pressed = false;
      distance = 0;
      if (!animate) { settle(); paint(); }
      refresh();
    },
    dispose() {
      stop();
      observer.disconnect();
      resize.disconnect();
      reduce.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
    },
  };
}
