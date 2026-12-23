import { expect, it } from "vitest";
import { curve, periods, ticks, type LineChartPoint } from "@/shared/ui/line-chart";

function point(day: number, value = 50): LineChartPoint {
  return { at: day * 86400000, label: String(day), axisLabel: String(day), values: [value] };
}
const history = (length: number) => Array.from({ length }, (_, day) => point(day));

it("자료가 충분하고 표시할 날짜가 서로 다른 기간만 남긴다", () => {
  expect(periods(history(7))).toEqual([{ label: "전체", start: 0 }]);
  expect(periods(history(21))).toEqual([{ label: "7일", start: 14 }, { label: "전체", start: 0 }]);
  expect(periods(history(365))).toEqual([
    { label: "7일", start: 358 }, { label: "30일", start: 335 }, { label: "전체", start: 0 },
  ]);
  expect(periods([point(1), point(40)])).toHaveLength(1);
  expect(periods([point(1), point(38), point(40)])).toEqual([{ label: "30일", start: 1 }, { label: "전체", start: 0 }]);
  expect(periods([point(1), point(3), point(5), point(10)])[0]).toEqual({ label: "7일", start: 2 });
});

it("세로축은 0부터 시작하고 모든 값을 포함한다", () => {
  expect(ticks([point(1, 20), point(2, 51)])).toEqual([0, 20, 40, 60]);
  for (let peak = 0; peak <= 100; peak++) {
    const levels = ticks([point(1, peak)]);
    expect(levels[0]).toBe(0);
    expect(levels.at(-1)).toBeGreaterThanOrEqual(peak);
    expect(levels.at(-1)).toBeLessThanOrEqual(100);
  }
});

it("두 점과 빈 날짜, 급변, 평탄부, 긴 기록에서도 실제 점을 지나고 두 값 사이에서만 움직인다", () => {
  const uneven = [point(1, 40), point(2, 41), point(4, 82), point(5, 82), point(6, 0), point(17, 100)];
  for (const data of [uneven.slice(0, 2), uneven, history(500)]) {
    const [start, ...segments] = curve(data, 0).split("C");
    expect(start).toBe(`M0 ${100 - data[0].values[0]}`);
    expect(segments).toHaveLength(data.length - 1);
    segments.forEach((segment, i) => {
      const [x1, y1, x2, y2, x, y] = segment.split(" ").map(Number);
      const a = 100 - data[i].values[0], b = 100 - data[i + 1].values[0];
      expect(x).toBeCloseTo(100 * (data[i + 1].at - data[0].at) / (data.at(-1)!.at - data[0].at));
      expect(y).toBe(b);
      expect(x1).toBeLessThan(x2);
      expect(x2).toBeLessThan(x);
      let previous = a;
      for (let step = 1; step <= 20; step++) {
        const t = step / 20, u = 1 - t;
        const value = u ** 3 * a + 3 * u ** 2 * t * y1 + 3 * u * t ** 2 * y2 + t ** 3 * b;
        expect(value).toBeGreaterThanOrEqual(Math.min(previous, b) - 1e-8);
        expect(value).toBeLessThanOrEqual(Math.max(previous, b) + 1e-8);
        previous = value;
      }
    });
  }
});
