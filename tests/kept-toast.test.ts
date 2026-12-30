import { expect, it } from "vitest";
import { KEPT_LIFE, keepToast, takeToast } from "@/shared/lib/kept-toast";

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
};
it("남긴 알림은 다음 화면에서 한 번만 보이고 오래되면 버린다", () => {
  const store = memory();
  keepToast("로그아웃했어요", 1000, store);
  expect(takeToast(2000, store)).toBe("로그아웃했어요");
  expect(takeToast(2000, store)).toBeNull();
  keepToast("로그아웃했어요", 1000, store);
  expect(takeToast(1000 + KEPT_LIFE, store)).toBeNull();
  store.setItem("mutsori-toast", "{");
  expect(takeToast(1000, store)).toBeNull();
});
