import { expect, it } from "vitest";
import { rubber, slideAt, slideEnd, spring, step } from "@/shared/lib/slide";

it("손잡이는 트랙 안에서만 움직인다", () => {
  expect(slideAt(-20, 200)).toBe(0);
  expect(slideAt(80, 200)).toBe(80);
  expect(slideAt(260, 200)).toBe(200);
  expect(slideAt(50, -10)).toBe(0);
});

it("70% 이상 밀고 놓아야 보내고, 그 전에는 되돌리며, 움직이지 않았으면 누른 것으로 본다", () => {
  expect(slideEnd(140, 140, 200)).toBe("confirm");
  expect(slideEnd(400, 400, 200)).toBe("confirm");
  expect(slideEnd(139, 139, 200)).toBe("back");
  expect(slideEnd(20, 180, 200)).toBe("back");
  expect(slideEnd(0, 0, 200)).toBe("tap");
  expect(slideEnd(3, 3, 200)).toBe("tap");
  expect(slideEnd(0, 0, 0)).toBe("tap");
  expect(slideEnd(50, 50, 0)).toBe("back");
});

it("끝을 넘겨도 늘어나는 폭에는 한계가 있다", () => {
  expect(rubber(-10)).toBe(0);
  expect(rubber(50)).toBeGreaterThan(rubber(10));
  expect(rubber(10000)).toBeLessThanOrEqual(12);
});

it("60Hz와 120Hz에서 손잡이가 채움을 앞서고 같은 시간에 같은 자리에 도착한다", () => {
  function sample(hz: number) {
    const knob = spring(), fill = spring();
    for (let frame = 0; frame < hz / 20; frame++) {
      for (let i = 0; i < 240 / hz; i++) {
        step(knob, 180, 65, .91, 1 / 240);
        step(fill, 180, 19, .91, 1 / 240);
      }
    }
    expect(knob.x).toBeGreaterThan(fill.x);
    return [knob.x, fill.x];
  }
  expect(sample(60)).toEqual(sample(120));
});

it("놓으면 손잡이가 먼저 돌아온 뒤 꼬리까지 멈춘다", () => {
  const knob = spring(180), fill = spring(180);
  for (let i = 0; i < 480; i++) {
    step(knob, 0, 26, .73, 1 / 240);
    step(fill, 0, 19, .91, 1 / 240);
    if (i === 24) expect(knob.x).toBeLessThan(fill.x);
  }
  expect(knob).toEqual(spring());
  expect(fill).toEqual(spring());
});
