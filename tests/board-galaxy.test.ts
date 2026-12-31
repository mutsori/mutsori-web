import { Vector3 } from "three";
import { expect, it } from "vitest";
import { alikePairs, closeness, gather, similarity, trigrams, type Alike } from "@/shared/lib/similar";
import { GRAPH_ISSUES } from "@/entities/board/model";
import { dotsOf, isIssue, KEYWORDS, meaningOf, nodeHref, pastIds, publishedIssues, starsOf } from "@/features/board-galaxy/published";
import { connect } from "@/features/board-galaxy/links";
import { detail, frameBudget } from "@/features/board-galaxy/quality";
import { arrange, hash, NEAR, nearArm, separate, sparseSpots, weight, type Dot, type Meaning } from "@/features/board-galaxy/layout";

const TAGS = ["교통", "주거", "교육", "환경", "의료", "일자리", "복지", "안전"];
const WORDS = ["심야버스", "빈집", "돌봄", "다회용기", "소아과", "교통비", "도서관", "태양광", "급식", "월세"];
/** 무작위가 아닌 가상 글. 번호가 같으면 늘 같은 글이다. */
const dot = (k: number): Dot => ({
  id: `post${String(k).padStart(12, "0")}`,
  title: `${WORDS[k % WORDS.length]}를 ${k % 3 ? "더 늘리면" : "지금처럼 두면"} 좋겠어요 ${k}`,
  tags: [TAGS[k % TAGS.length], TAGS[(k * 3 + 1) % TAGS.length]],
  likes: Math.floor(60 * hash(`likes${k}`) ** 3),
});
const dots = (n: number) => Array.from({ length: n }, (_, k) => dot(k));
const far = (a: { u: number; v: number }, b: { u: number; v: number }) => Math.hypot(a.u - b.u, a.v - b.v);
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

it("비슷함은 태그의 교집합÷합집합과 제목 세 글자 조각의 겹침이고, 순서를 바꿔도 같다", () => {
  expect([...trigrams("심야 버스를!")]).toEqual(["심야버", "야버스", "버스를"]);
  expect(trigrams("버스").size).toBe(0);
  const more = { title: "심야버스를 더 자주 운행하면 좋겠어요", tags: ["교통", "심야버스"] };
  const keep = { title: "지금 심야버스 운행 횟수를 유지해요", tags: ["심야버스", "교통"] };
  const library = { title: "도서관을 월요일에도 열어 주세요", tags: ["교육", "도서관"] };
  expect(similarity(more, more)).toBe(1);
  expect(similarity(more, keep)).toBe(similarity(keep, more));
  expect(similarity(more, keep)).toBeGreaterThan(0.5);
  expect(similarity(more, library)).toBe(0);
  // 태그만 같고 제목이 다르면 절반이다. 띄어쓰기와 대소문자는 점수를 바꾸지 않는다.
  expect(similarity({ title: "가나다라마", tags: ["교통"] }, { title: "바사아자차", tags: ["교통"] })).toBe(0.5);
  expect(similarity({ title: "심야 버스 Night", tags: [] }, { title: "심야버스night", tags: [] })).toBe(0.5);
  expect(similarity({ title: "", tags: [] }, { title: "", tags: [] })).toBe(0);
});

it("합치기 후보는 제목이 겹치는 글끼리만 무리 짓고 같은 자료면 순서까지 같다", () => {
  const posts = [
    { id: "a", title: "심야버스를 더 자주 운행하면 좋겠어요", tags: ["교통"] },
    { id: "b", title: "도서관을 월요일에도 열어 주세요", tags: ["교통"] },
    { id: "c", title: "지금 심야버스 운행 횟수를 유지해요", tags: ["교통"] },
    { id: "d", title: "심야버스 운행 횟수를 줄여요", tags: ["교통", "예산"] },
  ];
  const clusters = (all: (Alike & { id: string })[]) => gather(all, alikePairs(all));
  const found = clusters(posts);
  expect(found.map((one) => one.posts.map((p) => p.id))).toEqual([["a", "c", "d"]]);
  expect(clusters(posts.slice().reverse())[0].posts.map((p) => p.id).sort()).toEqual(["a", "c", "d"]);
  expect(found[0].score).toBeGreaterThan(0.5);
  expect(clusters([])).toEqual([]);
});

it("같은 자료면 늘 같은 자리이고, 원은 겹치지 않고 원반 안에 있다", () => {
  for (const n of [0, 1, 2, 3, 30, 120]) {
    const list = dots(n);
    const first = arrange(list);
    expect(first.size).toBe(n);
    expect([...arrange(dots(n))]).toEqual([...first]);
    // 공감 수가 서로 다르면 받은 순서와도 상관없다.
    const distinct = list.map((d, k) => ({ ...d, likes: k }));
    expect([...arrange(distinct.slice().reverse())].sort()).toEqual([...arrange(distinct)].sort());
    const spots = [...first.values()];
    for (const [i, a] of spots.entries()) {
      expect(Math.hypot(a.u, a.v) + a.r, `${n}개`).toBeLessThanOrEqual(1.0001);
      for (const b of spots.slice(i + 1)) expect(far(a, b), `${n}개`).toBeGreaterThanOrEqual(a.r + b.r);
    }
  }
});

it("공감이 많을수록 가운데에 있고 크며, 비슷한 글일수록 가깝다", () => {
  const list = dots(120);
  const spots = arrange(list);
  const ranked = list.slice().sort((a, b) => b.likes - a.likes);
  const middle = (group: Dot[]) => mean(group.map((d) => Math.hypot(spots.get(d.id)!.u, spots.get(d.id)!.v)));
  expect(middle(ranked.slice(0, 12))).toBeLessThan(middle(ranked.slice(60)) * 0.5);
  expect(spots.get(ranked[0].id)!.r).toBeGreaterThan(spots.get(ranked[119].id)!.r);
  // 넓이는 가장 작은 넓이에 공감 수를 더한 만큼이다.
  expect(weight(6) ** 2 - weight(0) ** 2).toBeCloseTo(6);
  const pairs = list.flatMap((a, i) => list.slice(i + 1).map((b) => ({ score: similarity(a, b), gap: far(spots.get(a.id)!, spots.get(b.id)!) })));
  expect(mean(pairs.filter((p) => p.score >= 0.5).map((p) => p.gap))).toBeLessThan(mean(pairs.filter((p) => p.score < 0.15).map((p) => p.gap)) * 0.8);
});

it("글 하나가 늘거나 공감이 하나 늘어도 다른 글의 자리는 거의 그대로다", () => {
  for (const n of [30, 119]) {
    const before = arrange(dots(n));
    const moved = (after: Map<string, { u: number; v: number }>) => [...before].map(([id, spot]) => far(spot, after.get(id)!)).sort((a, b) => a - b);
    // 새 글 하나(공감 0)
    const added = moved(arrange([...dots(n), { id: "zzzznewpost00000", title: "새로 올라온 글이에요", tags: ["교통"], likes: 0 }]));
    expect(added.at(-1), `${n}개에 하나 더`).toBeLessThan(0.05);
    // 가운데쯤 있는 글에 공감 하나
    const list = dots(n);
    list[7] = { ...list[7], likes: list[7].likes + 1 };
    const liked = moved(arrange(list));
    expect(liked[Math.floor(n * 0.8)], `${n}개에서 공감 하나`).toBeLessThan(0.05);
  }
});

it("글이 셋 이하일 때도 공감 수에 따라 넓이가 달라지고 어느 방향으로 돌아도 겹치지 않는다", () => {
  for (const short of [true, false]) for (const n of [0, 1, 2, 3]) {
    const list = dots(n).map((d, i) => ({ ...d, likes: [5, 0, 7][i] }));
    const spots = sparseSpots(list, short);
    expect(spots.size).toBe(n);
    const scale = n ? spots.get(list[0].id)!.r / weight(list[0].likes) : 0;
    for (const [i, d] of list.entries()) {
      const a = spots.get(d.id)!;
      expect(a.r).toBeCloseTo(scale * weight(d.likes));
      expect(Math.hypot(a.u, a.v) + a.r).toBeLessThanOrEqual(1);
      for (const other of list.slice(i + 1)) {
        const b = spots.get(other.id)!;
        expect(far(a, b)).toBeGreaterThan(a.r + b.r);
      }
    }
    if (n === 3) expect(spots.get(list[2].id)).toMatchObject({ u: 0, v: 0 });
  }
});

it("글이 늘어도 높이는 그대로이고 중심과 위아래를 구분한다", () => {
  const first = arrange(dots(40)), added = arrange(dots(41).map((d, i) => i === 40 ? { ...d, likes: 0 } : d));
  const spots = [...first.values()];
  expect(spots[0].h).toBeGreaterThan(0.2);
  expect(spots.some((p) => p.h < 0)).toBe(true);
  expect(spots.slice(1).some((p) => p.h > 0)).toBe(true);
  for (const [id, p] of first) expect(added.get(id)?.h).toBe(p.h);
});

it("투영 뒤에 겹친 글을 벌리고 화면 가장자리와 확대 단추 자리를 비운다", () => {
  for (const [width, height] of [[356, 250], [545, 446]]) {
    const points = [
      { x: 80, y: 75, r: 12 }, { x: 80, y: 75, r: 8 }, { x: 90, y: 72, r: 10 },
      { x: width + 30, y: height - 2, r: 13 }, { x: 3, y: -4, r: 9 },
    ];
    const before = points.map((p) => p.r);
    separate(points, 3, width, height, 1);
    expect(points.map((p) => p.r)).toEqual(before);
    for (const [i, p] of points.entries()) {
      expect(p.x - p.r).toBeGreaterThanOrEqual(0);
      expect(p.x + p.r).toBeLessThanOrEqual(width);
      expect(p.y - p.r).toBeGreaterThanOrEqual(0);
      expect(p.y + p.r).toBeLessThanOrEqual(height - (p.x > width - 130 ? 52 : 0));
      for (const q of points.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(p.r + q.r);
    }
  }
});

it("공통 태그가 있는 글만 잇고 높이까지 따져 고른 글에서 가까운 세 개를 강조한다", () => {
  const items = [0, 0.5, 0.2, 0.3, 0.4, 0.01].map((h, i) => ({
    node: { ...dot(i), tags: i === 5 ? ["의료"] : ["교통"] },
    world: new Vector3(0, h, 0),
  }));
  const edges = connect(items, items[0].node.id);
  expect(edges.some(({ a, b }) => a === items[5] || b === items[5])).toBe(false);
  expect(edges.filter((e) => e.strong).map((e) => e.b)).toEqual(items.slice(2, 5));
});

it("은하팔 가까이 옮겨도 글의 크기를 지키고 처음 자리에서 멀리 벗어나지 않는다", () => {
  for (const spot of arrange(dots(120)).values()) {
    const p = nearArm(spot);
    expect(nearArm(spot)).toEqual(p);
    expect(far(spot, p)).toBeLessThanOrEqual(0.140001);
    expect(p.r).toBe(spot.r);
    expect(Math.hypot(p.u, p.v) + p.r).toBeLessThanOrEqual(1.0001);
  }
});

it("120개에서도 공통 태그를 표시하고 같은 쌍을 중복으로 잇지 않는다", () => {
  const items = dots(120).map((node, i) => ({ node, world: new Vector3(i, 0, 0) }));
  const edges = connect(items, items[0].node.id);
  const pairs = new Set<string>();
  expect(edges.filter((edge) => !edge.strong).length).toBeGreaterThan(50);
  expect(edges.filter((edge) => edge.strong)).toHaveLength(3);
  expect(edges.length).toBeLessThanOrEqual(items.length + 2);
  for (const { a, b, tag } of edges) {
    expect(a.node.tags).toContain(tag);
    expect(b.node.tags).toContain(tag);
    pairs.add([a.node.id, b.node.id].sort().join("/"));
  }
  expect(pairs.size).toBe(edges.length);
});

it("공개 이슈 셋은 주제어로 모두 이어지고, 표현의 자유를 다루는 두 이슈는 그 말로 이어진다", () => {
  const { nodes, colored } = publishedIssues(Object.keys(KEYWORDS).map((slug) => ({
    slug, short_title: slug, question: slug, topic: "society" as const, is_example: false,
  })));
  expect(colored).toEqual(["사회·젠더"]);
  // 분야가 달라도 이어져야 하므로 분야는 빼고 본다. 어느 이슈를 골라도, 어느 순서여도 같다.
  const items = nodes.map((node, i) => ({ node: { ...node, tags: node.tags.slice(1) }, world: new Vector3(i, 0, 0) }));
  for (const order of [items, [...items].reverse()]) for (const active of [null, ...items.map((i) => i.node.id)]) {
    const edges = connect(order, active);
    expect(edges.map((e) => e.tag).sort()).toEqual(["표현의 자유", "헌법재판소", "헌법재판소"].sort());
  }
});

/** 태그와 상관없이 정한 가상의 주제. 주제가 같은 글끼리만 뜻이 가깝다. */
const topic = (id: string) => Math.floor(hash(id + ":topic") * 12);
const sameTopic: Meaning = (a, b) => (topic(a) === topic(b) ? 0.6 : 0);
/** 실제 이슈 세 개의 코사인. 조희대↔국가보안법 0.844, 조희대↔외국인 0.816, 국가보안법↔외국인 0.845. */
const REAL = { issues: ["chief", "security", "foreign"], plain: [], pairs: [[0, 1, 0.844], [0, 2, 0.816], [1, 2, 0.845]] as [number, number, number][] };
const three = (likes = 0) => REAL.issues.map((slug) => ({ id: "issue:" + slug, slug, title: slug, tags: [slug], likes }));

it("코사인은 0.72를 0, 0.92를 1로 펴고, 느슨하게 관련된 글의 아래 끝이 곁에 두는 기준이다", () => {
  expect([0.5, 0.72, 0.82, 0.92, 0.99].map(closeness).map((value) => Number(value.toFixed(3)))).toEqual([0, 0, 0.5, 1, 1]);
  expect(closeness(0.8)).toBeCloseTo(NEAR);
  expect(closeness(0.78)).toBeLessThan(NEAR);
  expect(closeness(0.845)).toBeGreaterThan(closeness(0.816));
});

it("서버가 준 쌍은 점 번호로 묻고, 벡터가 없는 점이 끼면 모른다고 답한다", () => {
  const nodes = ["a", "b", "c"].map((id) => ({ id, title: id, tags: [], likes: 0 }));
  expect(meaningOf(undefined)).toBeUndefined();
  expect(meaningOf({ nodes })).toBeUndefined();
  const meaning = meaningOf({ nodes, near: { issues: ["law"], plain: [2], pairs: [[0, 1, 0.92], [1, 3, 0.82]] } })!;
  expect(meaning("a", "b")).toBe(1);
  expect(meaning("b", "a")).toBe(1);
  expect(meaning("issue:law", "b")).toBeCloseTo(0.5);
  // 둘 다 벡터가 있는데 쌍에 없으면 가깝지 않은 것이다.
  expect(meaning("a", "issue:law")).toBe(0);
  // 벡터가 없는 글(c)과 서버가 모르는 이슈는 글자로 견주게 둔다.
  expect(meaning("a", "c")).toBeUndefined();
  expect(meaning("a", "issue:other")).toBeUndefined();
});

it("뜻이 가까운 글끼리 가까이 놓고, 글 0·1·2·3·40·120개에서 겹치지 않으며 같은 자료면 같은 자리다", () => {
  for (const n of [0, 1, 2, 3, 40, 120]) {
    const list = dots(n);
    const first = n <= 3 ? sparseSpots(list, false, sameTopic) : arrange(list, undefined, sameTopic);
    expect(first.size).toBe(n);
    expect([...(n <= 3 ? sparseSpots(dots(n), false, sameTopic) : arrange(dots(n), undefined, sameTopic))]).toEqual([...first]);
    const spots = [...first.values()];
    for (const [i, a] of spots.entries()) {
      expect(Math.hypot(a.u, a.v) + a.r, `${n}개`).toBeLessThanOrEqual(1.0001);
      for (const b of spots.slice(i + 1)) expect(far(a, b), `${n}개`).toBeGreaterThanOrEqual(a.r + b.r);
    }
    if (n < 40) continue;
    const gaps = (spots: Map<string, { u: number; v: number }>, same: boolean) => mean(list.flatMap((a, i) => list.slice(i + 1)
      .filter((b) => (topic(a.id) === topic(b.id)) === same).map((b) => far(spots.get(a.id)!, spots.get(b.id)!))));
    expect(gaps(first, true), `${n}개`).toBeLessThan(gaps(first, false) * 0.7);
    // 벡터가 없으면 전처럼 태그와 제목의 글자로 놓는다. 그때는 이 주제끼리 모이지 않는다.
    expect([...arrange(list, undefined, () => undefined)]).toEqual([...arrange(list)]);
    expect(gaps(arrange(list), true)).toBeGreaterThan(gaps(arrange(list), false) * 0.9);
    // 공감이 많을수록 가운데라는 규칙은 그대로다.
    const ranked = list.slice().sort((a, b) => b.likes - a.likes);
    const middle = (group: Dot[]) => mean(group.map((d) => Math.hypot(first.get(d.id)!.u, first.get(d.id)!.v)));
    expect(middle(ranked.slice(0, n / 10))).toBeLessThan(middle(ranked.slice(n / 2)) * 0.5);
    // 새 글이 하나 와도 앞선 글은 그대로다.
    const added = arrange([...list, { id: "zzzznewpost00000", title: "새로 올라온 글이에요", tags: ["교통"], likes: 0 }], undefined, sameTopic);
    expect(Math.max(...[...first].map(([id, spot]) => far(spot, added.get(id)!))), `${n}개에 하나 더`).toBeLessThan(0.05);
  }
});

it("찬반 이슈는 공감 수와 상관없이 받은 순서대로 가운데부터 놓는다", () => {
  const issues = three(10).map((issue) => ({ ...issue, pinned: true }));
  const spots = arrange([...dots(40), ...issues], undefined, meaningOf({ nodes: dots(40), near: { ...REAL, pairs: REAL.pairs.map(([i, j, score]) => [i + 40, j + 40, score]) } }));
  expect(spots.size).toBe(43);
  const center = issues.map((issue) => Math.hypot(spots.get(issue.id)!.u, spots.get(issue.id)!.v));
  expect(center[0]).toBe(0);
  expect(Math.max(...center)).toBeLessThan(Math.min(...dots(40).map((d) => Math.hypot(spots.get(d.id)!.u, spots.get(d.id)!.v))));
  // 글이 늘어도 이슈의 자리는 그대로다.
  const more = arrange([...dots(41), ...issues], undefined, sameTopic);
  expect(far(more.get(issues[0].id)!, spots.get(issues[0].id)!)).toBe(0);
});

it("찬반 이슈가 된 묶음은 제 별 대신 그 자리에 이슈의 별을 놓고, 화면이 모르는 이슈면 보통 글로 남는다", () => {
  const node = (id: string, more = {}) => ({ id, title: id, tags: ["교통"], likes: 12, ...more });
  const published = { nodes: ["bus", "law"].map((slug) => ({ id: "issue:" + slug, slug, title: slug, question: slug, tone: 0, tags: ["경제"], likes: 0 })), colored: ["경제"] };
  const ticket = node("ticket", { posts: ["a", "b"], issue: "bus" });
  const stars = starsOf(published, [node("old"), ticket, node("late", { issue: "new" })]);
  expect(stars.map((one) => one.id)).toEqual(["issue:law", "old", "issue:bus", "late"]);
  expect(stars[2]).toEqual({ ...published.nodes[0], from: ticket });
  expect(isIssue(stars[3])).toBe(false);
  expect(nodeHref(stars[2])).toBe("/issues/bus");
  // 묶음이나 원글을 골라도 그 이슈의 별을 찾는다.
  expect(stars.map(pastIds)).toEqual([[], [], ["ticket", "a", "b"], []]);
  // 묶음을 풀었으면 공감이 많은 글의 자리에 별 하나만 놓고, 어느 원글을 골라도 그 별을 찾는다.
  const loose = starsOf(published, [node("a", { issue: "bus", likes: 3 }), node("old"), node("b", { issue: "bus" })]);
  expect(loose.map((one) => one.id)).toEqual(["issue:law", "old", "issue:bus"]);
  expect(pastIds(loose[2])).toEqual(["b", "a", "b"]);
  // 이슈의 뜻은 올라오기 전 묶음의 벡터로 견준다.
  const meaning = meaningOf({ nodes: [node("old"), ticket], near: { issues: ["law"], plain: [], pairs: [[0, 1, 0.92], [1, 2, 0.82]] } })!;
  expect([meaning("issue:bus", "old"), meaning("ticket", "old")]).toEqual([1, 1]);
  expect(meaning("issue:law", "issue:bus")).toBeCloseTo(0.5);
});

it("찬반 이슈로 올라가면 공감이 같은 글이 있어도 그 자리에서 크기만 커지고, 다른 글은 움직이지 않는다", () => {
  for (const n of [4, 30, 119]) for (const near of [undefined, sameTopic]) for (const count of [1, 12]) {
    const list = dots(n).map((d) => ({ ...d, likes: d.likes % 6 }));
    const risen = list.filter((_, i) => i % 9 === 3).slice(0, count);
    const published = { nodes: [...three(), ...risen.map((d) => ({ ...three()[0], id: "issue:" + d.id, slug: d.id }))].map((issue) => ({ ...issue, question: issue.slug, tone: 0 })), colored: [] };
    const place = (stars: ReturnType<typeof starsOf>) => arrange(dotsOf(stars).seats, undefined, near);
    const before = place([...published.nodes.slice(0, 3), ...list]);
    const after = place(starsOf(published, list.map((d) => (risen.includes(d) ? { ...d, issue: d.id } : d))));
    expect(after.size).toBe(before.size);
    const drawn = (d: Dot) => after.get(d.id)!.shown!;
    for (const [id, spot] of before) expect({ ...after.get(id), shown: undefined }).toEqual({ ...spot, shown: undefined });
    for (const d of risen) expect(drawn(d)).toBeGreaterThan(Math.max(...list.filter((one) => !risen.includes(one)).map(drawn)));
    // 여럿이 커져도 별이 차지하는 넓이는 정한 비율을 넘지 않는다.
    expect([...after.values()].reduce((sum, spot) => sum + spot.shown! ** 2, 0)).toBeLessThanOrEqual(0.3401);
  }
});

it("점이 셋 이하이면 뜻이 가까운 쌍일수록 가깝고, 첫 점은 가운데이며 원이 겹치지 않는다", () => {
  const issues = three();
  const meaning = meaningOf({ nodes: [], near: REAL })!;
  for (const short of [true, false]) {
    const spots = sparseSpots(issues, short, meaning);
    const [chief, security, foreign] = issues.map((issue) => spots.get(issue.id)!);
    expect([chief.u, chief.v]).toEqual([0, 0]);
    // 조희대↔외국인(0.816)이 가장 멀고, 국가보안법↔외국인(0.845)이 가장 가깝다. 차이가 거리에 드러난다.
    expect(far(chief, foreign)).toBeGreaterThan(far(chief, security) * 1.15);
    expect(far(chief, security)).toBeGreaterThan(far(security, foreign));
    // 세 변의 길이는 뜻에서 나온 거리 그대로다.
    const reach = short ? 0.72 : 0.92;
    for (const [a, b, cosine] of [[chief, security, 0.844], [chief, foreign, 0.816], [security, foreign, 0.845]] as const)
      expect(far(a, b)).toBeCloseTo((1.25 - closeness(cosine)) * reach, 5);
    for (const [i, a] of [chief, security, foreign].entries()) {
      expect(Math.hypot(a.u, a.v) + a.r).toBeLessThanOrEqual(1);
      // 제목이 들어갈 틈이 있다.
      for (const b of [chief, security, foreign].slice(i + 1)) expect(far(a, b)).toBeGreaterThan(a.r + b.r + 0.08);
      // 거리를 맞춘 자리는 은하 팔 쪽으로 당기지 않는다.
      expect([nearArm(a).u, nearArm(a).v]).toEqual([a.u, a.v]);
    }
    expect([...sparseSpots(three(), short, meaning)]).toEqual([...spots]);
    // 거의 같은 글과 관계없는 글도 원이 닿지 않고 원반 안에 있다.
    for (const score of [0, 1]) for (const n of [2, 3]) {
      const packed = [...sparseSpots(issues.slice(0, n), short, () => score).values()];
      for (const [i, a] of packed.entries()) {
        expect(Math.hypot(a.u, a.v) + a.r).toBeLessThanOrEqual(1.0001);
        for (const b of packed.slice(i + 1)) expect(far(a, b)).toBeGreaterThan(a.r + b.r);
      }
    }
    // 둘이면 가까울수록 붙는다.
    const pair = (score: number) => { const [a, b] = [...sparseSpots(issues.slice(0, 2), short, () => score).values()]; return far(a, b); };
    expect(pair(0.8)).toBeLessThan(pair(0.4));
    // 한 쌍이라도 뜻을 모르면 전처럼 정해 둔 자리다.
    const partial: Meaning = (a, b) => ([a, b].includes(issues[2].id) ? undefined : 0.6);
    expect([...sparseSpots(issues, short, partial)]).toEqual([...sparseSpots(issues, short)]);
  }
});

it("선은 뜻이 가까운 점끼리 잇고, 함께 가진 태그가 없으면 이름 없이 잇는다. 벡터가 없는 점은 전처럼 같은 태그로 잇는다", () => {
  const node = (id: string, tags: string[]) => ({ id, title: id, tags, likes: 0 });
  const items = [node("a", ["교통"]), node("b", ["주거"]), node("c", ["교통"]), node("d", ["교통", "환경"]), node("e", ["환경"])]
    .map((one, i) => ({ node: one, world: new Vector3(i, 0, 0) }));
  // a↔b는 뜻이 가깝고 태그가 다르다. a↔c는 태그가 같지만 뜻이 멀다. d와 e는 벡터가 없다.
  const meaning: Meaning = (x, y) => ([x, y].some((id) => id === "d" || id === "e") ? undefined : [x, y].sort().join() === "a,b" ? 0.7 : 0.1);
  const edges = connect(items, null, meaning).map(({ a, b, tag }) => [[a.node.id, b.node.id].sort().join(), tag]);
  expect(edges).toContainEqual(["a,b", ""]);
  expect(edges.some(([pair]) => pair === "a,c")).toBe(false);
  // c는 뜻이 가까운 점이 없어 벡터가 없는 d와 같은 태그로 이어진다.
  expect(edges).toContainEqual(["c,d", "교통"]);
  expect(edges).toContainEqual(["d,e", "환경"]);
  // 가까움이 기준(0.4)에 못 미치면 잇지 않는다.
  expect(connect(items.slice(0, 2), null, () => NEAR - 0.01)).toEqual([]);
  expect(connect(items.slice(0, 2), null, () => NEAR)).toHaveLength(1);
  // 고른 점은 뜻이 가까운 순서로 셋까지 잇는다.
  const many = dots(8).map((one, i) => ({ node: one, world: new Vector3(i, 0, 0) }));
  const ranked: Meaning = (x, y) => { const other = x === many[0].node.id ? y : x; return 0.4 + many.findIndex((p) => p.node.id === other) / 20; };
  expect(connect(many, many[0].node.id, ranked).filter((e) => e.strong).map((e) => e.b)).toEqual([many[7], many[6], many[5]]);
  // 실제 이슈 셋은 주제어 없이도 모두 이어진다.
  const real = three().map((one, i) => ({ node: one, world: new Vector3(i, 0, 0) }));
  expect(connect(real, null, meaningOf({ nodes: [], near: REAL })).map((e) => e.tag)).toEqual(["", "", ""]);
  expect(real.every((p) => isIssue(p.node))).toBe(true);
  expect(isIssue(items[0].node)).toBe(false);
});

it("잠깐 멈추거나 탭을 숨긴 시간은 빼고 계속 느릴 때만 배경을 줄인다", () => {
  const budget = frameBudget();
  for (let i = 0; i < 3; i++) expect(budget.sample(100)).toBe(0);
  budget.reset();
  for (let i = 0; i < 16; i++) expect(budget.sample(i % 2 ? 110 : 33)).toBe(0);
  for (let i = 0; i < 15; i++) expect(budget.sample(55)).toBe(0);
  expect(budget.sample(55)).toBe(1);
  budget.reset();
  for (let i = 0; i < 32; i++) expect(budget.sample(33)).toBe(1);
});

it("아주 느리면 네 번 만에 성운 적분을 멈추고 가장 낮은 단계에서도 은하팔을 남긴다", () => {
  const budget = frameBudget();
  for (let i = 0; i < 3; i++) expect(budget.sample(240)).toBe(0);
  const next = detail[budget.sample(240)];
  expect(next.samples).toBe(0);
  expect(next.ratio).toBe(1);
  for (let i = 0; i < 30; i++) budget.sample(240);
  const last = budget.sample(240);
  expect(last).toBe(detail.length - 1);
  expect(detail[last].fraction).toBeGreaterThan(0);
});

it("빈 게시판에는 예시를 뺀 공개 이슈를 정한 수까지 같은 크기로 올리고 이슈 주소로 연결한다", () => {
  const sample = { slug: "sample", short_title: "예시", topic: "education" as const, is_example: true, question: "예시인가요?" };
  const rows = ["도서관 확대", "등교 시간", "심야 버스", "새 학기"].map((title, i) => ({
    ...sample, slug: "test-" + i, is_example: false, short_title: title,
    question: title + ", 찬성하나요, 반대하나요?", topic: i === 2 ? "society" as const : sample.topic,
  }));
  const { nodes, colored } = publishedIssues([sample, ...rows]);
  expect(nodes.map(nodeHref)).toEqual(["/issues/test-0", "/issues/test-1", "/issues/test-2", "/issues/test-3"]);
  expect(nodes.map((node) => node.likes)).toEqual([0, 0, 0, 0]);
  expect(publishedIssues(Array.from({ length: GRAPH_ISSUES + 1 }, (_, i) => ({ ...rows[0], slug: "many-" + i }))).nodes).toHaveLength(GRAPH_ISSUES);
  expect(colored).toEqual(["교육", "사회·젠더"]);
  expect(similarity(nodes[0], nodes[1])).toBe(0.5);
  expect(similarity(nodes[0], nodes[2])).toBe(0);
  // 별의 색은 먼저 공개한 차례로 정해, 새 이슈가 생겨도 있던 이슈의 색은 그대로다.
  const tones = (list: typeof rows) => Object.fromEntries(publishedIssues(list).nodes.map((node) => [node.slug, node.tone]));
  expect(new Set(Object.values(tones(rows))).size).toBe(rows.length);
  expect(tones([{ ...rows[0], slug: "newest" }, ...rows])).toMatchObject(tones(rows));
  // 홈의 첫 이슈는 오래됐어도 맨 앞이라 은하의 가운데에 놓인다.
  const lead = publishedIssues([...rows, { ...rows[0], slug: "chief-justice-impeachment" }]).nodes;
  expect(lead.slice(0, 3).map((node) => node.slug)).toEqual(["chief-justice-impeachment", "test-0", "test-1"]);
  const center = sparseSpots(lead.slice(0, 3), false).get(lead[0].id)!;
  expect([center.u, center.v]).toEqual([0, 0]);
  expect(publishedIssues([sample])).toEqual({ nodes: [], colored: [] });
  expect(nodeHref({ id: "a" })).toBe("/board/a");
  expect(nodeHref({ id: "b", posts: ["a", "c"] })).toBe("/board?group=b");
});
