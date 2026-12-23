/** 밀어서 확인하는 손잡이의 판정. 화면 없이 시험할 수 있게 따로 둔다. */
export const SLIDE_DONE = 0.7;
/** 이만큼도 움직이지 않았으면 민 것이 아니라 누른 것으로 본다. */
export const SLIDE_TAP = 4;

/** 손잡이가 갈 수 있는 범위 안으로 맞춘다. */
export const slideAt = (moved: number, travel: number) => Math.min(Math.max(moved, 0), Math.max(travel, 0));

/** 손을 뗐을 때 할 일. moved는 뗀 자리, far는 그동안 가장 멀리 간 거리다. */
export const slideEnd = (moved: number, far: number, travel: number): "confirm" | "tap" | "back" =>
  travel > 0 && moved / travel >= SLIDE_DONE ? "confirm" : far < SLIDE_TAP ? "tap" : "back";
