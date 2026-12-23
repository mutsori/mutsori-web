import { beforeEach, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.hoisted(() => vi.stubEnv("NODE_ENV", "development"));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
}));
import { DISTRICTS } from "@/entities/district/model";
import { demoLogin, leave, me, residence, saveDemographics, saveLeaning, voice } from "@mock/api";
import { getIssue, getResults, getTrend, listIssues, survey } from "@mock/data";

const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
const mine = async () => (await me()).json();
beforeEach(() => jar.clear());

it("가상 로그인부터 동네, 목소리, 성향 진단, 탈퇴까지 이어진다", async () => {
  expect(await mine()).toBeNull();
  expect((await voice(post({ issue: 1, choice: 1, baseRevision: 0 }))).status).toBe(401);
  await demoLogin();
  expect(jar.get("ms_in")).toBe("1");

  const early = await voice(post({ issue: 1, choice: 1, baseRevision: 0 }));
  expect([early.status, (await early.json()).code]).toEqual([409, "residence"]);
  expect((await residence(post({ district: "없는 곳", truthful: true, adult: true, consent: true }))).status).toBe(400);
  expect((await residence(post({ district: DISTRICTS[0].code, truthful: true, adult: true, consent: true }))).status).toBe(200);

  expect(await (await voice(post({ issue: 1, choice: 1, baseRevision: 0 }))).json()).toEqual({ ok: true, revision: 1, held: false });
  const stale = await voice(post({ issue: 1, choice: 2, baseRevision: 0 }));
  expect([stale.status, (await stale.json()).code]).toEqual([409, "revision"]);
  expect((await voice(post({ issue: 1, choice: 2, baseRevision: 1 }))).status).toBe(200);
  expect((await voice(post({ issue: 99, choice: 1, baseRevision: 0 }))).status).toBe(400);

  const { version, questions } = await survey();
  const answers = questions.map((question) => 2 * question.direction);
  expect((await saveLeaning(post({ method: "diagnosis", version, answers, consent: true }))).status).toBe(200);
  expect((await saveLeaning(post({ method: "self", side: "center", consent: true }))).status).toBe(200);
  expect((await saveDemographics(post({ birthDate: "2020-01-01", gender: "f", consent: true }))).status).toBe(400);
  expect((await saveDemographics(post({ birthDate: "1990-01-01", gender: "f", consent: true }))).status).toBe(200);

  expect(await mine()).toMatchObject({
    provider: "demo", admin: false, residence: { code: DISTRICTS[0].code }, self: "center",
    diagnosis: { version, band: "right" }, demographics: { gender: "f" }, voices: { 1: 2 }, revisions: { 1: 2 },
  });
  await leave();
  expect(await mine()).toBeNull();
});

it("가상 결과는 다시 읽어도 같고 비율의 합이 100이다", async () => {
  const issues = await listIssues();
  expect(issues.length).toBeGreaterThan(1);
  for (const summary of issues) {
    const issue = (await getIssue(summary.slug))!;
    const results = await getResults(issue);
    expect(await getResults(issue)).toBe(results);
    if (!results.share) { expect(results.n).toBeNull(); continue; }
    expect(results.share.yes + results.share.no + results.share.unsure).toBe(100);
    expect(Number.isInteger(results.n)).toBe(true);
    const trend = await getTrend(issue.id, results);
    expect(trend.at(-1)?.share).toEqual(results.share);
    expect(trend.every((point) => point.share.yes + point.share.no + point.share.unsure === 100)).toBe(true);
  }
});
