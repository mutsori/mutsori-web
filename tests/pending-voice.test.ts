import { expect, it } from "vitest";
import { forgetChoice, keepChoice, PENDING_LIFE, recallChoice } from "@/features/voice/pending";

const tab = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

it("남겨 둔 선택을 같은 이슈에서만 돌려준다", () => {
  const store = tab();
  keepChoice(7, 1, 1000, store);
  expect(recallChoice(7, 2000, store)).toBe(1);
  expect(recallChoice(8, 2000, store)).toBeNull();
  expect(recallChoice(7, 2000, store)).toBe(1);
});

it("다시 고르면 마지막 선택만 남고, 지우면 사라진다", () => {
  const store = tab();
  keepChoice(7, 1, 1000, store);
  keepChoice(7, 3, 1500, store);
  expect(recallChoice(7, 2000, store)).toBe(3);
  forgetChoice(store);
  expect(recallChoice(7, 2000, store)).toBeNull();
  expect(store.data.size).toBe(0);
});

it("30분이 지나면 버린다", () => {
  const store = tab();
  keepChoice(7, 2, 1000, store);
  expect(recallChoice(7, 1000 + PENDING_LIFE - 1, store)).toBe(2);
  expect(recallChoice(7, 1000 + PENDING_LIFE, store)).toBeNull();
  expect(store.data.size).toBe(0);
});

it("모양이 다르거나 시계가 거꾸로 간 값은 버린다", () => {
  for (const raw of ["{", "null", '{"issue":7,"choice":4,"at":1000}', '{"issue":"7","choice":1,"at":1000}', '{"issue":7,"choice":1,"at":9999}', '{"issue":7,"choice":1}']) {
    const store = tab();
    store.setItem("mutsori-pending-voice", raw);
    expect(recallChoice(7, 2000, store)).toBeNull();
    expect(store.data.size).toBe(0);
  }
});

it("이슈 번호와 선택, 시각 말고는 남기지 않는다", () => {
  const store = tab();
  keepChoice(7, 1, 1000, store);
  expect([...store.data.entries()]).toEqual([["mutsori-pending-voice", '{"issue":7,"choice":1,"at":1000}']]);
});

it("저장소를 쓸 수 없어도 오류 없이 넘어간다", () => {
  const broken = { getItem: () => { throw new Error("막힘"); }, setItem: () => { throw new Error("막힘"); }, removeItem: () => { throw new Error("막힘"); } };
  expect(() => keepChoice(7, 1, 1000, broken)).not.toThrow();
  expect(recallChoice(7, 2000, broken)).toBeNull();
  expect(() => forgetChoice(broken)).not.toThrow();
  expect(() => keepChoice(7, 1)).not.toThrow();
  expect(recallChoice(7)).toBeNull();
});
