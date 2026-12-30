import { expect, it } from "vitest";
import { box, fit, leaves, union, visible, wheelStep } from "@/widgets/issue-view/map-zoom";

const map = box("-20 0 1020 1690");
it("보이는 범위는 지도 자리의 비율을 따르고 가운데가 같다", () => {
  const wide = visible(map, 480, 480);
  expect(wide.h).toBeCloseTo(1690);
  expect(wide.w).toBeCloseTo(1690);
  expect(wide.x + wide.w / 2).toBeCloseTo(490);
  expect(visible(map, 0, 0)).toEqual(map);
});
it("고른 지역이 화면 가운데에 꽉 찬다", () => {
  const seoul = box("227 285 118 147");
  const { k, x, y } = fit(seoul, map);
  expect(k).toBeCloseTo(1020 / 118);
  expect(k * (227 + 59) + x).toBeCloseTo(490);
  expect(k * (285 + 73.5) + y).toBeCloseTo(845);
  expect(union(map, box("300 -126 639 799"))).toEqual({ x: -20, y: -126, w: 1020, h: 1816 });
});
it("맞춘 크기보다 충분히 줄여야 전국으로 돌아간다", () => {
  expect(leaves(7, 8)).toBe(false);
  expect(leaves(4, 8)).toBe(true);
});
it("휠 한 칸은 1.5배를 넘지 않고 벌리는 동작은 부드럽게 따른다", () => {
  expect(2 ** wheelStep({ deltaY: -120, deltaMode: 0, ctrlKey: true })).toBeLessThan(1.5);
  expect(wheelStep({ deltaY: -2, deltaMode: 0, ctrlKey: true })).toBeCloseTo(0.04);
  expect(wheelStep({ deltaY: 100, deltaMode: 0, ctrlKey: false })).toBeCloseTo(-0.2);
});
