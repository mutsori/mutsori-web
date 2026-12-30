import type { GraphNode } from "@/entities/board";
import { LEAD_ISSUE, TOPICS, type Topic } from "@/shared/config";

type Issue = { slug: string; short_title: string; question: string; topic: Topic; is_example: boolean };
export type PublishedIssue = GraphNode & { slug: string; question: string };
export type Published = { nodes: PublishedIssue[]; colored: string[] };

/** 이슈를 잇는 주제어. 설명에 있는 말만 쓰고 한쪽 주장에서 온 말은 반대쪽 말과 함께 넣는다.
 * 선에는 두 이슈가 함께 가진 첫 말이 붙으므로 모두에게 있는 말은 맨 뒤에 둔다. */
export const KEYWORDS: Record<string, string[]> = {
  "chief-justice-impeachment": ["사법권 독립", "비상계엄", "헌법재판소"],
  "national-security-act-abolition": ["표현의 자유", "안보", "법 개정", "헌법재판소"],
  "foreigners-political-activity": ["표현의 자유", "국내 정치 영향", "외국인의 권리", "법 개정", "헌법재판소"],
};

/** 홈 첫 화면의 이슈를 맨 앞(은하의 가운데)에 두고 나머지는 메뉴와 같은 공개 순서다. 공감이 없는 찬반 이슈는 동일한 크기로 그리며 수치를 표시하지 않는다. */
export function publishedIssues(issues: Issue[]): Published {
  const real = issues.filter((i) => !i.is_example);
  const nodes = [...real.filter((i) => i.slug === LEAD_ISSUE), ...real.filter((i) => i.slug !== LEAD_ISSUE)].slice(0, 3).map((i) => ({
    id: "issue:" + i.slug, slug: i.slug, title: i.short_title, question: i.question,
    tags: [TOPICS[i.topic], ...(KEYWORDS[i.slug] ?? [])], likes: 0,
  }));
  return { nodes, colored: [...new Set(nodes.map((i) => i.tags[0]))] };
}

export function nodeHref(node: Pick<GraphNode, "id" | "posts"> & { slug?: string }) {
  if (node.slug) return "/issues/" + node.slug;
  return node.posts ? `/board?group=${node.id}` : `/board/${node.id}`;
}
