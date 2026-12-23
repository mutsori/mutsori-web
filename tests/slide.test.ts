import { expect, it } from "vitest";
import { slideAt, slideEnd } from "@/shared/lib/slide";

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
