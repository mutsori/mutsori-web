import Link from "next/link";
import styled from "styled-components";
import type { IssueSummary } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { subText } from "@/shared/ui";
import { CHOICES, type Share } from "./model";

const Bar = styled.span`
  display:flex; height:22px; margin-top:var(--space-4); border-radius:5px; overflow:hidden; background:var(--line); outline:1px solid var(--field); outline-offset:-1px;
  &[data-thin] { height:10px; margin:0; border-radius:3px }
  [data-yes] { background:var(--yes) }
  [data-no] { background:var(--no) }
  i + i { box-shadow:inset 1px 0 var(--surface) }
  [data-unsure] { background:var(--line); box-shadow:inset 1px 0 var(--ink) }
  /* 값이 바뀌면 칸이 밀리듯 움직인다. 0인 칸도 그려 두어야 새로 생길 때 튀지 않는다. */
  @media (prefers-reduced-motion:no-preference) { i { transition:flex-grow .45s cubic-bezier(.2,.8,.2,1) } }
`;

/** 세 비율을 상대 너비로 써서 반올림 합계가 달라도 끝까지 채운다. */
export function ShareBar({ share, thin }: { share: Share; thin?: boolean }) {
  return (
    <Bar aria-hidden data-thin={thin || undefined}>
      <i data-yes style={{ flex: share.yes }} />
      <i data-no style={{ flex: share.no }} />
      <i data-unsure style={{ flex: share.unsure }} />
    </Bar>
  );
}

export const IssueCardList = styled.ul`
  display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr)); gap:var(--space-3); margin-top:var(--space-3); padding:0; list-style:none;
`;

const Card = styled(Link)`
  display:flex; flex-direction:column; gap:10px; height:100%; padding:var(--space-4);
  border:1px solid var(--line); border-radius:var(--radius-panel); text-decoration:none;
  &:hover { border-color:var(--ink) }
  [data-meta] { ${subText} }
  strong { flex:1; font-size:var(--text-lg); line-height:1.4 }
  [data-result] { display:flex; justify-content:space-between; flex-wrap:wrap; gap:var(--space-1) var(--space-3); font-size:var(--text-sm) }
`;

export function IssueCard({ issue, mine }: { issue: IssueSummary; mine?: number }) {
  const { share } = issue;
  return (
    <Card href={`/issues/${issue.slug}`}>
      <span data-meta>{TOPICS[issue.topic]}{issue.is_example && " 예시"}{share && `, ${issue.n?.toLocaleString("ko-KR")}명 참여`}</span>
      <strong>{issue.question}</strong>
      {share && <ShareBar share={share} thin />}
      <span data-result>
        <span>{share ? `찬성 ${share.yes}%, 반대 ${share.no}%` : "의견을 모으고 있어요"}</span>
        {mine && <b>내 목소리: {CHOICES[mine - 1]}</b>}
      </span>
    </Card>
  );
}
