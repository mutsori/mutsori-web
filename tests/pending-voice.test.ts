import { expect, it } from "vitest";
import { forgetChoice, keepChoice, keptChoices } from "@/features/voice/kept-store";
import { forgetIn, keepIn, KEPT_LIFE, readKept } from "@/features/voice/pending";

const KEY = "mutsori-kept-voices";
const disk = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};
const choices = (kept: ReturnType<typeof readKept>) => Object.fromEntries(Object.entries(kept).map(([issue, { choice }]) => [issue, choice]));

it("이슈마다 하나씩 여러 개를 남기고 다시 읽는다", () => {
  const store = disk();
  let kept = keepIn({}, 7, 1, 1000, store);
  kept = keepIn(kept, 8, 2, 1500, store);
  kept = keepIn(kept, 9, 3, 1600, store);
  expect(choices(kept)).toEqual({ 7: 1, 8: 2, 9: 3 });
  expect(choices(readKept(2000, store))).toEqual({ 7: 1, 8: 2, 9: 3 });
});

it("같은 이슈를 다시 밀면 마지막 선택만 남는다", () => {
  const store = disk();
  const kept = keepIn(keepIn(keepIn({}, 7, 1, 1000, store), 8, 2, 1000, store), 7, 3, 1500, store);
  expect(choices(kept)).toEqual({ 7: 3, 8: 2 });
  expect(choices(readKept(2000, store))).toEqual({ 7: 3, 8: 2 });
});

it("한 이슈만 지우거나 모두 지운다", () => {
  const store = disk();
  const kept = keepIn(keepIn({}, 7, 1, 1000, store), 8, 2, 1000, store);
  const one = forgetIn(kept, 7, store);
  expect(choices(one)).toEqual({ 8: 2 });
  expect(choices(readKept(2000, store))).toEqual({ 8: 2 });
  expect(forgetIn(one, undefined, store)).toEqual({});
  expect(store.data.size).toBe(0);
  expect(readKept(2000, store)).toEqual({});
});

it("7일이 지난 것만 버리고 저장소에서도 지운다", () => {
  const store = disk();
  keepIn(keepIn({}, 7, 2, 1000, store), 8, 1, 5000, store);
  expect(choices(readKept(1000 + KEPT_LIFE - 1, store))).toEqual({ 7: 2, 8: 1 });
  expect(choices(readKept(1000 + KEPT_LIFE, store))).toEqual({ 8: 1 });
  expect(JSON.parse(store.data.get(KEY)!)).toEqual({ 8: { choice: 1, at: 5000 } });
  expect(readKept(5000 + KEPT_LIFE, store)).toEqual({});
  expect(store.data.size).toBe(0);
  expect(KEPT_LIFE).toBe(7 * 24 * 60 * 60 * 1000);
});

it("모양이 다르거나 시계가 거꾸로 간 값은 버린다", () => {
  for (const raw of ["{", "null", "[]", '"7"', '{"7":{"choice":4,"at":1000}}', '{"x":{"choice":1,"at":1000}}', '{"0":{"choice":1,"at":1000}}', '{"7":{"choice":1,"at":9999}}', '{"7":{"choice":1}}', '{"7":null}', '{"issue":7,"choice":1,"at":1000}']) {
    const store = disk();
    store.setItem(KEY, raw);
    expect(readKept(2000, store)).toEqual({});
    expect(store.data.size).toBe(0);
  }
  const store = disk();
  store.setItem(KEY, '{"7":{"choice":4,"at":1000},"8":{"choice":2,"at":1000}}');
  expect(choices(readKept(2000, store))).toEqual({ 8: 2 });
});

it("이슈 번호와 선택, 시각 말고는 남기지 않는다", () => {
  const store = disk();
  keepIn(keepIn({}, 7, 1, 1000, store), 8, 3, 1200, store);
  expect([...store.data.entries()]).toEqual([[KEY, '{"7":{"choice":1,"at":1000},"8":{"choice":3,"at":1200}}']]);
});

it("저장소를 쓸 수 없어도 오류 없이 넘어가고 메모리에는 남는다", () => {
  const broken = { getItem: () => { throw new Error("막힘"); }, setItem: () => { throw new Error("막힘"); }, removeItem: () => { throw new Error("막힘"); } };
  expect(choices(keepIn({}, 7, 1, 1000, broken))).toEqual({ 7: 1 });
  expect(readKept(2000, broken)).toEqual({});
  expect(forgetIn({ 7: { choice: 1, at: 1000 } }, 7, broken)).toEqual({});
  // 저장소가 없는 곳(여기서는 Node)에서도 화면이 쓰는 함수가 이 탭의 메모리로 이어진다.
  expect(() => keepChoice(7, 1)).not.toThrow();
  keepChoice(8, 2);
  expect(keptChoices()).toEqual({ 7: 1, 8: 2 });
  forgetChoice(7);
  expect(keptChoices()).toEqual({ 8: 2 });
  forgetChoice();
  expect(keptChoices()).toEqual({});
});
