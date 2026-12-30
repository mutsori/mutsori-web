/** 배경만 단계적으로 줄인다. 글과 연결선, 누르는 영역에는 같은 월드 좌표와 CSS 픽셀을 쓴다. */
export const detail = [
  { ratio: 1.75, fraction: 1, samples: 8 },
  { ratio: 1.25, fraction: 0.62, samples: 4 },
  { ratio: 1, fraction: 0.32, samples: 0 },
  { ratio: 1, fraction: 0.14, samples: 0 },
] as const;

/** 기기 이름을 추측하지 않고 연속으로 그린 프레임을 잰다. 한두 번 멈춘 것은 무시한다. */
export function frameBudget() {
  let level = 0, slow = 0, verySlow = 0, frames = 0;
  function reset() { slow = verySlow = frames = 0; }
  return {
    reset,
    sample(ms: number) {
      if (level === detail.length - 1 || ms <= 0) return level;
      frames++;
      if (ms > 46) slow++;
      verySlow = ms > 85 ? verySlow + 1 : 0;
      if (verySlow >= 4) {
        level = Math.min(detail.length - 1, level + 2);
        reset();
      } else if (frames >= 16) {
        if (slow >= 9) level++;
        reset();
      }
      return level;
    },
  };
}
