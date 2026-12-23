/** 밀어서 확인하는 손잡이의 판정. 화면 없이 시험할 수 있게 따로 둔다. */
export const SLIDE_DONE = 0.7;
/** 이만큼도 움직이지 않았으면 민 것이 아니라 누른 것으로 본다. */
export const SLIDE_TAP = 4;

/** 손잡이가 갈 수 있는 범위 안으로 맞춘다. */
export const slideAt = (moved: number, travel: number) => Math.min(Math.max(moved, 0), Math.max(travel, 0));

/** 손을 뗐을 때 할 일. moved는 뗀 자리, far는 그동안 가장 멀리 간 거리다. */
export const slideEnd = (moved: number, far: number, travel: number): "confirm" | "tap" | "back" =>
  travel > 0 && moved / travel >= SLIDE_DONE ? "confirm" : far < SLIDE_TAP ? "tap" : "back";

export const unit = (x: number) => slideAt(x, 1);
export const rubber = (extra: number) => 12 * Math.tanh(Math.max(0, extra) / 70);

export const spring = (x = 0) => ({ x, v: 0 });
export type Spring = ReturnType<typeof spring>;

/** 초 단위 반암시적 오일러 적분. 호출자는 한 번에 최대 1/240초만 전진한다. */
export function step(s: Spring, goal: number, frequency: number, damping: number, dt: number) {
  s.v += ((goal - s.x) * frequency ** 2 - 2 * frequency * damping * s.v) * dt;
  s.x += s.v * dt;
  if (Math.abs(goal - s.x) < 0.0001 && Math.abs(s.v) < 0.002) {
    s.x = goal;
    s.v = 0;
  }
}

/** 양 끝 반원 사이를 잇는다. 손잡이 아래에서는 막이 솟고 액체의 목은 좁아진다. */
export function ribbon(left: number, right: number, radius: number, center: number, rise: number, span: number, y = 0) {
  const a = Math.max(left, center - span);
  const b = Math.min(right, center + span);
  const l = (center - a) * .5, r = (b - center) * .5;
  const h = radius + rise;
  const start = radius + rise * (1 - (center - a) / span) ** 2;
  const end = radius + rise * (1 - (b - center) / span) ** 2;
  return `M${left} ${y-start} H${a}
    C${a+l} ${y-start} ${center-l} ${y-h} ${center} ${y-h}
    C${center+r} ${y-h} ${b-r} ${y-end} ${b} ${y-end} H${right}
    a${end} ${end} 0 0 1 0 ${2*end} H${b}
    C${b-r} ${y+end} ${center+r} ${y+h} ${center} ${y+h}
    C${center-l} ${y+h} ${a+l} ${y+start} ${a} ${y+start} H${left}
    a${start} ${start} 0 0 1 0 ${-2*start} Z`;
}
