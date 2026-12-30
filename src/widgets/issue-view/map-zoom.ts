/** 지도 확대 계산. 좌표는 모두 전국 지도(map.json의 V)의 단위다. */
export type Box = { x: number; y: number; w: number; h: number };
export type View = { k: number; x: number; y: number };

export const box = (viewBox: string): Box => {
  const [x, y, w, h] = viewBox.split(/[ ,]+/).map(Number);
  return { x, y, w, h };
};

/** 전국 지도는 비율을 지켜 가운데에 그리므로, 남는 자리까지 넣은 실제로 보이는 범위를 구한다. */
export function visible(map: Box, width: number, height: number): Box {
  if (!width || !height) return map;
  const scale = Math.min(width / map.w, height / map.h);
  const w = width / scale, h = height / scale;
  return { x: map.x + (map.w - w) / 2, y: map.y + (map.h - h) / 2, w, h };
}

/** target이 frame 안에 꽉 차게 하는 배율과 이동. */
export function fit(target: Box, frame: Box): View {
  const k = Math.min(frame.w / target.w, frame.h / target.h);
  return { k, x: frame.x + frame.w / 2 - k * (target.x + target.w / 2), y: frame.y + frame.h / 2 - k * (target.y + target.h / 2) };
}

export const union = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

/** 지역에 맞춘 크기보다 이만큼 줄이면 한 단계 위인 전국으로 돌아간다. */
export const leaves = (k: number, fitted: number) => k < fitted * 0.75;

/** 휠 한 칸이 너무 크게 뛰지 않게 막는다. 트랙패드를 벌리는 동작은 ctrlKey가 붙은 작은 값으로 온다. */
export function wheelStep({ deltaY, deltaMode, ctrlKey }: Pick<WheelEvent, "deltaY" | "deltaMode" | "ctrlKey">) {
  const step = -deltaY * (deltaMode === 1 ? 0.05 : deltaMode ? 1 : 0.002) * (ctrlKey ? 10 : 1);
  return Math.max(-0.5, Math.min(0.5, step));
}
