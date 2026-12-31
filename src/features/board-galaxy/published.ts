import { closeness, COLORED_TAGS, GRAPH_ISSUES, ISSUE_LIKES, type Graph, type GraphNode } from "@/entities/board";
import { LEAD_ISSUE, TOPICS, type Topic } from "@/shared/config";
import type { Dot, Meaning } from "./layout";

type Issue = { slug: string; short_title: string; question: string; topic: Topic; is_example: boolean };
/** tone은 먼저 공개한 이슈부터 센 차례다. 새 이슈가 생겨도 있던 별의 색이 바뀌지 않는다.
 * from은 이 이슈가 된 글이나 묶음이다. 은하에서 그 별의 자리를 이어받는다. */
export type PublishedIssue = GraphNode & { slug: string; question: string; tone: number; from?: GraphNode };
export type Published = { nodes: PublishedIssue[]; colored: string[] };

/** 이슈의 주제어. 목록에 보이고, 뜻이 가까워 이어진 선에 이름표로 붙는다. 벡터가 없을 때만 이 말로 잇는다.
 * 설명에 있는 말만 쓰고 한쪽 주장에서 온 말은 반대쪽 말과 함께 넣는다.
 * 선에는 두 이슈가 함께 가진 첫 말이 붙으므로 모두에게 있는 말은 맨 뒤에 둔다. */
export const KEYWORDS: Record<string, string[]> = {
  "chief-justice-impeachment": ["사법권 독립", "비상계엄", "헌법재판소"],
  "national-security-act-abolition": ["표현의 자유", "안보", "법 개정", "헌법재판소"],
  "foreigners-political-activity": ["표현의 자유", "국내 정치 영향", "외국인의 권리", "법 개정", "헌법재판소"],
};

/** 홈 첫 화면의 이슈를 맨 앞(은하의 가운데)에 두고 나머지는 메뉴와 같은 공개 순서다. 공감이 없는 찬반 이슈는 동일한 크기로 그리며 수치를 표시하지 않는다.
 * 그래프 응답의 가까운 쌍을 만드는 서버도 같은 순서로 같은 수(GRAPH_ISSUES)만큼 고른다. */
export function publishedIssues(issues: Issue[]): Published {
  const real = issues.filter((i) => !i.is_example);
  const nodes = [...real.filter((i) => i.slug === LEAD_ISSUE), ...real.filter((i) => i.slug !== LEAD_ISSUE)].slice(0, GRAPH_ISSUES).map((i) => ({
    id: "issue:" + i.slug, slug: i.slug, title: i.short_title, question: i.question, tone: real.length - 1 - real.indexOf(i),
    tags: [TOPICS[i.topic], ...(KEYWORDS[i.slug] ?? [])], likes: 0,
  }));
  // 따로 모을 수 있는 분야는 태그 색의 수까지다. 넘는 분야는 "찬반 이슈"로 함께 모인다.
  return { nodes, colored: [...new Set(nodes.map((i) => i.tags[0]))].slice(0, COLORED_TAGS) };
}

/** 은하의 점이 찬반 이슈인지. 아니면 게시판의 글이나 묶음이다. */
export const isIssue = (node: object): node is PublishedIssue => "slug" in node;

/** 이슈가 된 글이나 묶음을 이슈의 주소로 찾는다. 묶음을 풀어 여럿이면 공감이 가장 많은 것이 자리를 물려주고, 나머지는 원글로 넣는다. */
function risenOf(nodes: GraphNode[]) {
  const risen = new Map<string, GraphNode>();
  for (const { issue } of nodes) {
    if (!issue || risen.has(issue)) continue;
    const all = nodes.filter((node) => node.issue === issue);
    const top = all.reduce((a, b) => (b.likes > a.likes ? b : a));
    risen.set(issue, all.length > 1 ? { ...top, posts: all.flatMap((node) => node.posts ?? [node.id]) } : top);
  }
  return risen;
}
/** 은하에 함께 띄울 이슈와 글. 이슈가 된 글이나 묶음은 제 별 대신 그 자리에 이슈의 별을 놓는다. 순서가 곧 자리이므로 받은 순서를 지킨다.
 * 화면을 연 뒤에 공개되어 화면이 아직 모르는 이슈라면 별이 사라지지 않게 보통 글로 띄운다. */
export function starsOf(published: Published, nodes: GraphNode[]): GraphNode[] {
  const risen = risenOf(nodes), known = new Map(published.nodes.map((issue) => [issue.slug, issue]));
  return [...published.nodes.filter((issue) => !risen.has(issue.slug)), ...nodes.flatMap((node) => {
    const issue = node.issue && known.get(node.issue), from = risen.get(node.issue ?? "");
    if (!issue || !from) return [node];
    return from.id === node.id ? [{ ...issue, from }] : [];
  })];
}
/**
 * 별마다 배치에 넘길 점. dots는 무리로 나눠 볼 때, seats(별과 같은 순서)는 은하에서 자리를 잡을 때 쓴다.
 * 글과 함께 있을 때 찬반 이슈의 넓이는 공감이 가장 많은 글의 1.5배쯤으로 두어 늘 가장 밝은 별이 되게 한다.
 * 게시판에서 올라온 이슈는 글이던 때의 점으로 자리를 정해 그 자리에서 커지고, 나머지 이슈는 가운데부터 먼저 놓는다.
 */
export function dotsOf(nodes: GraphNode[]) {
  const mixed = nodes.some((node) => !isIssue(node) || node.from);
  const brightest = 1.5 * Math.max(ISSUE_LIKES, ...nodes.map((node) => (isIssue(node) ? node.from?.likes ?? 0 : node.likes)));
  const dots = new Map(nodes.map((node): [GraphNode, Dot] => [node, mixed && isIssue(node) ? { ...node, likes: brightest, pinned: true } : node]));
  const seats = nodes.map((node): Dot => (isIssue(node) && node.from ? { ...node.from, bulk: brightest } : dots.get(node)!));
  return { dots, seats };
}
/** 이 별이 되기 전의 번호들. 묶음의 원글과, 이슈가 된 글이나 묶음이다. */
export function pastIds(node: GraphNode): string[] {
  const from = isIssue(node) ? node.from : undefined;
  return [...(from ? [from.id] : []), ...(from?.posts ?? node.posts ?? [])];
}

const pair = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
/**
 * 서버가 준 가까운 쌍을 점 번호로 묻는 함수로 바꾼다. 둘 다 벡터가 있으면 0~1(쌍에 없으면 0), 아니면 undefined다.
 * 글이나 묶음에서 올라온 이슈는 그 글이나 묶음의 벡터로 견준다. 서버가 쌍을 주지 않았으면(키 없음, 시험판) 함수도 없다.
 */
export function meaningOf(graph: Pick<Graph, "nodes" | "near"> | undefined): Meaning | undefined {
  const near = graph?.near;
  if (!near) return undefined;
  const ids = [...graph.nodes.map((node) => node.id), ...near.issues.map((slug) => "issue:" + slug)];
  const plain = new Set(near.plain);
  const known = new Set(ids.filter((_, i) => !plain.has(i)));
  const scores = new Map(near.pairs.map(([i, j, cosine]) => [pair(ids[i], ids[j]), closeness(cosine)]));
  const past = new Map([...risenOf(graph.nodes)].map(([slug, from]) => ["issue:" + slug, from.id]));
  return (one, other) => {
    const a = past.get(one) ?? one, b = past.get(other) ?? other;
    return known.has(a) && known.has(b) ? scores.get(pair(a, b)) ?? 0 : undefined;
  };
}

export function nodeHref(node: Pick<GraphNode, "id" | "posts"> & { slug?: string }) {
  if (node.slug) return "/issues/" + node.slug;
  return node.posts ? `/board?group=${node.id}` : `/board/${node.id}`;
}
