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
import { isBoardId, type Graph } from "@/entities/board/model";
import { arrange } from "@/features/board-galaxy/layout";
import { connect } from "@/features/board-galaxy/links";
import { meaningOf } from "@/features/board-galaxy/published";
import { demoLogin, hideItem, leave, likePost, me, myBoard, postGraph, postList, postThread, removeComment, removePost, residence, results as liveResults, saveDemographics, saveLeaning, voice, writeComment, writePost } from "@mock/api";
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
  expect((await (await voice(post({ issue: 1, choice: 1, baseRevision: 0 }))).json()).code).toBe("demographics");
  expect((await saveDemographics(post({ birthDate: "1996-02-29", gender: "f", consent: true }))).status).toBe(200);

  expect(await (await voice(post({ issue: 1, choice: 1, baseRevision: 0 }))).json()).toEqual({ ok: true, revision: 1, held: false });
  const stale = await voice(post({ issue: 1, choice: 2, baseRevision: 0 }));
  expect([stale.status, (await stale.json()).code]).toEqual([409, "revision"]);
  expect((await voice(post({ issue: 1, choice: 2, baseRevision: 1 }))).status).toBe(200);
  expect((await voice(post({ issue: 99, choice: 1, baseRevision: 0 }))).status).toBe(400);
  const live = await liveResults(post({}), { params: Promise.resolve({ id: "1" }) });
  expect([live.status, typeof (await live.json()).at]).toEqual([200, "number"]);
  expect((await liveResults(post({}), { params: Promise.resolve({ id: "99" }) })).status).toBe(404);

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

it("가상 게시판은 쪽을 넘기고, 가입을 마친 계정의 글, 공감, 댓글, 숨기기를 받는다", async () => {
  const list = async (query: string) => (await postList(new Request(`http://localhost/api/board/posts?${query}`))).json();
  const at = (id: string) => ({ params: Promise.resolve({ id }) });
  const first = await list("page=1");
  expect([first.posts.length, first.pages, first.total]).toEqual([20, 2, 24]);
  expect(first.posts.every((one: { id: string }) => isBoardId(one.id))).toBe(true);
  expect((await list("page=99")).page).toBe(2);
  expect((await list(`tag=${encodeURIComponent("교통")}`)).total).toBe(6);

  const draft = { title: "시험으로 쓰는 글이에요", body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "본문은 열 글자를 넘게 써요." }] }] }, tags: ["시험"], stance: null };
  expect((await writePost(post(draft))).status).toBe(401);
  await demoLogin();
  expect((await (await writePost(post(draft))).json()).code).toBe("residence");
  await residence(post({ district: DISTRICTS[0].code, truthful: true, adult: true, consent: true }));
  expect((await (await writePost(post(draft))).json()).code).toBe("demographics");
  await saveDemographics(post({ birthDate: "1996-02-29", gender: "f", consent: true }));
  expect((await writePost(post({ ...draft, tags: [] }))).status).toBe(400);
  const { id } = await (await writePost(post(draft))).json();
  expect((await list("page=1")).posts[0].id).toBe(id);

  expect(await (await likePost(post({ on: true }), at(id))).json()).toEqual({ liked: true, likes: 1 });
  const parent = (await (await writeComment(post({ body: "댓글", stance: 1 }), at(id))).json()).id;
  await writeComment(post({ body: "답글", stance: null, parent }), at(id));
  await removeComment(post({}), at(parent));
  const { comments } = await (await postThread(post({}), at(id))).json();
  expect(comments.map((one: { state: string; who: number | null }) => [one.state, one.who])).toEqual([["deleted", null], ["ok", 0]]);

  expect((await removePost(post({}), at(first.posts[0].id))).status).toBe(404);
  await hideItem(post({ kind: "post", id: first.posts[0].id, on: true }));
  const my = await (await myBoard(new Request(`http://localhost/api/board/me?post=${id}`))).json();
  expect(my).toMatchObject({ hiddenPosts: [first.posts[0].id], post: { mine: true, liked: true } });
  await removePost(post({}), at(id));
  expect((await postThread(post({}), at(id))).status).toBe(404);
});

it("가상 그래프는 벡터 없이 글만 주고, 화면은 태그와 제목의 글자로 자리와 선을 정한다", async () => {
  const graph: Graph = await (await postGraph(new Request("http://localhost/api/board/graph?size=phone&tag="))).json();
  expect(Object.keys(graph).sort()).toEqual(["colored", "nodes", "read"]);
  expect(graph.nodes.length).toBeGreaterThan(3);
  expect(Object.keys(graph.nodes[0]).sort()).toEqual(["id", "likes", "tags", "title"]);
  // 가까운 쌍이 없으면 뜻을 묻는 함수도 없고, 그때 자리와 선은 전과 같은 방법으로 나온다.
  const meaning = meaningOf(graph);
  expect(meaning).toBeUndefined();
  const spots = arrange(graph.nodes, undefined, meaning);
  expect(spots.size).toBe(graph.nodes.length);
  const edges = connect(graph.nodes.map((node) => ({ node, world: { distanceToSquared: () => 1, x: 0, z: 0 } as never })), null, meaning);
  expect(edges.length).toBeGreaterThan(0);
  expect(edges.every((edge) => edge.a.node.tags.includes(edge.tag) && edge.b.node.tags.includes(edge.tag))).toBe(true);
});
