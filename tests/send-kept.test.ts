import { expect, it, vi } from "vitest";
import { sendKept, sendKeptOnce } from "@/features/voice/send-kept";

type Post = Parameters<typeof sendKept>[2];
const ok = (revision = 1, held = false) => ({ data: { revision, held } });
const fail = (status: number, code?: string) => ({ error: "안 됐어요", status, code });
const nobody = { voices: {}, revisions: {} };

/** 보관소 흉내. 성공한 것을 지우는 일은 화면과 같이 sent가 맡는다. */
function setup(kept: Record<number, 1 | 2 | 3>, replies: Record<number, ReturnType<typeof ok> | ReturnType<typeof fail>> = {}) {
  const left = { ...kept };
  const post = vi.fn<Post>(async (issue) => replies[issue] ?? ok());
  const forget = vi.fn((issue: number) => { delete left[issue]; });
  const sent = vi.fn((issue: number) => { delete left[issue]; });
  return { left, post, forget, sent };
}

it("남겨 둔 의견을 이슈 차례대로 하나씩 보내고 성공한 것만 지운다", async () => {
  const s = setup({ 9: 3, 7: 1, 8: 2 });
  expect(await sendKept({ 9: 3, 7: 1, 8: 2 }, { voices: {}, revisions: { 8: 4 } }, s.post, s.sent, s.forget)).toBe(3);
  expect(s.post.mock.calls).toEqual([[7, 1, 0], [8, 2, 4], [9, 3, 0]]);
  expect(s.sent.mock.calls).toEqual([[7, 1, { revision: 1, held: false }], [8, 2, { revision: 1, held: false }], [9, 3, { revision: 1, held: false }]]);
  expect(s.left).toEqual({});
});

it("앞의 것이 끝난 뒤에 다음 것을 보낸다", async () => {
  const order: string[] = [];
  const post: Post = async (issue) => { order.push(`보냄 ${issue}`); await Promise.resolve(); return ok(); };
  await sendKept({ 7: 1, 8: 2 }, nobody, post, async (issue) => { await Promise.resolve(); order.push(`끝 ${issue}`); }, () => {});
  expect(order).toEqual(["보냄 7", "끝 7", "보냄 8", "끝 8"]);
});

it("이미 같은 의견을 낸 이슈는 보내지 않고 지우고, 다른 의견을 낸 이슈는 덮어쓰지 않고 남긴다", async () => {
  const s = setup({ 7: 1, 8: 2, 9: 3 });
  expect(await sendKept({ 7: 1, 8: 2, 9: 3 }, { voices: { 7: 1, 8: 1 }, revisions: { 7: 1, 8: 1 } }, s.post, s.sent, s.forget)).toBe(1);
  expect(s.post.mock.calls).toEqual([[9, 3, 0]]);
  expect(s.forget.mock.calls).toEqual([[7]]);
  expect(s.left).toEqual({ 8: 2 });
});

it.each([[401, undefined], [429, undefined], [409, "residence"], [409, "demographics"]])("%i %s 오류에서는 멈추고 남은 것을 그대로 둔다", async (status, code) => {
  const s = setup({ 7: 1, 8: 2, 9: 3 }, { 8: fail(status, code) });
  expect(await sendKept({ 7: 1, 8: 2, 9: 3 }, nobody, s.post, s.sent, s.forget)).toBe(1);
  expect(s.post.mock.calls.map(([issue]) => issue)).toEqual([7, 8]);
  expect(s.left).toEqual({ 8: 2, 9: 3 });
  expect(s.forget).not.toHaveBeenCalled();
});

it("그 밖의 오류는 그 이슈만 남기고 다음으로 간다", async () => {
  const s = setup({ 7: 1, 8: 2, 9: 3 }, { 7: fail(0), 8: fail(409, "revision") });
  expect(await sendKept({ 7: 1, 8: 2, 9: 3 }, nobody, s.post, s.sent, s.forget)).toBe(1);
  expect(s.post.mock.calls.map(([issue]) => issue)).toEqual([7, 8, 9]);
  expect(s.left).toEqual({ 7: 1, 8: 2 });
});

it("다시 부르면 남은 것만 보낸다", async () => {
  const s = setup({ 7: 1, 8: 2, 9: 3 }, { 8: fail(429) });
  await sendKept({ 7: 1, 8: 2, 9: 3 }, nobody, s.post, s.sent, s.forget);
  s.post.mockClear();
  s.post.mockImplementation(async () => ok());
  // 서버에 저장된 7번은 내 정보에도 들어 있다.
  expect(await sendKept(s.left, { voices: { 7: 1 }, revisions: { 7: 1 } }, s.post, s.sent, s.forget)).toBe(2);
  expect(s.post.mock.calls.map(([issue]) => issue)).toEqual([8, 9]);
  expect(s.left).toEqual({});
});

it("보내는 동안 다시 불러도 두 번 보내지 않는다", async () => {
  const s = setup({ 7: 1, 8: 2 });
  let release = () => {};
  s.post.mockImplementation(() => new Promise((resolve) => { release = () => resolve(ok()); }));
  const first = sendKeptOnce({ 7: 1, 8: 2 }, nobody, s.post, s.sent, s.forget);
  expect(await sendKeptOnce({ 7: 1, 8: 2 }, nobody, s.post, s.sent, s.forget)).toBeNull();
  expect(s.post).toHaveBeenCalledTimes(1);
  release();
  await vi.waitFor(() => expect(s.post).toHaveBeenCalledTimes(2));
  release();
  expect(await first).toBe(2);
  expect(s.post.mock.calls.map(([issue]) => issue)).toEqual([7, 8]);
  // 끝난 뒤에는 다시 보낼 수 있고, 남은 것이 없으면 아무것도 보내지 않는다.
  expect(await sendKeptOnce(s.left, nobody, s.post, s.sent, s.forget)).toBe(0);
  expect(s.post).toHaveBeenCalledTimes(2);
});
