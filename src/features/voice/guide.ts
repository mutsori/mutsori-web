export function needsGuide(me: { voices: object; held?: unknown } | null | undefined, kept: object) {
  return me !== undefined && !me?.held && !Object.keys(me?.voices ?? {}).length && !Object.keys(kept).length;
}

const key = "mutsori:voice-guide:v1";
let seen = false;
export function finishGuide() {
  if (seen) return;
  seen = true;
  try { localStorage.setItem(key, "1"); }
  catch { try { sessionStorage.setItem(key, "1"); } catch { /* 이 탭의 메모리만 쓴다. */ } }
}

const delay = 500, lift = 1400, pause = 300, slide = 1500;
/** 소수점 좌표 때문에 다 보여도 1에 조금 못 미칠 수 있다. */
const SHOWN = 0.98;
const rise = "translateY(-6px)";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const frames = (transform: string) => [
  { transform: "none", easing: "ease-in-out" }, { transform, easing: "ease-in-out" }, { transform: "none" },
];

export function promptChoice(row: HTMLElement) {
  if (!reduced() && !row.getAnimations().length) row.animate(frames(rise), lift);
}

export function watchGuide(group: HTMLElement, row: HTMLElement) {
  try { seen ||= localStorage.getItem(key) === "1"; }
  catch { /* 저장소가 막혀도 안내한다. */ }
  try { seen ||= sessionStorage.getItem(key) === "1"; } catch { /* 메모리만 쓴다. */ }
  if (seen || reduced()) return;
  const knob = group.querySelector("[data-guide] svg")!;
  let up: Animation | undefined, right: Animation | undefined;
  function stop() {
    up?.cancel();
    right?.cancel();
  }
  const observer = new IntersectionObserver(([entry]) => {
    stop();
    if (entry.intersectionRatio < SHOWN || seen || reduced()) return;
    up = row.animate(frames(rise), { duration: lift, delay });
    right = knob.animate(frames("translateX(18px)"), { duration: slide, delay: delay + lift + pause });
    right.onfinish = finishGuide;
  }, { threshold: SHOWN });
  observer.observe(group);
  return () => { observer.disconnect(); stop(); };
}
