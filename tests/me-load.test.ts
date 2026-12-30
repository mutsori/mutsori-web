import { afterEach, expect, it, vi } from "vitest";
import { loadMe } from "@/entities/me/load";

afterEach(() => vi.unstubAllGlobals());
const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

it("로그인하지 않았다는 답만 null로 보고, 서버나 연결 문제는 던져서 로그인 상태를 지킨다", async () => {
  answer(200, { admin: false });
  expect(await loadMe("/api/me")).toEqual({ admin: false });
  answer(200, null);
  expect(await loadMe("/api/me")).toBeNull();
  answer(401, { error: "로그인이 필요해요." });
  expect(await loadMe("/api/me")).toBeNull();
  answer(503, { error: "점검 중" });
  await expect(loadMe("/api/me")).rejects.toThrow("503");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
  await expect(loadMe("/api/me")).rejects.toThrow();
});
