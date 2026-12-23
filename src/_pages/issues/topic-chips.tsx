import Link from "next/link";
import styled from "styled-components";
import type { IssueSummary } from "@/shared/api";
import { TOPIC_KEYS, TOPICS, type Topic } from "@/shared/config";

const Chips = styled.nav`
  display:flex; gap:var(--space-2); margin:14px 0 0; padding:3px; overflow-x:auto; scrollbar-width:none;
  a {
    flex:none; display:inline-flex; align-items:center; min-height:var(--tap); padding:0 var(--space-4);
    border:1px solid var(--ink); border-radius:var(--radius-pill); font-size:var(--text-md); text-decoration:none;
  }
  [aria-current] { background:var(--selected); color:var(--on-selected) }
`;

export function TopicChips({ issues, current }: { issues: IssueSummary[]; current?: Topic }) {
  const used = TOPIC_KEYS.filter((t) => t === current || issues.some((i) => i.topic === t));
  return (
    <Chips aria-label="분야">
      <Link href="/issues" aria-current={current ? undefined : "page"}>전체</Link>
      {used.map((t) => <Link key={t} href={`/topics/${t}`} aria-current={t === current ? "page" : undefined}>{TOPICS[t]}</Link>)}
    </Chips>
  );
}
