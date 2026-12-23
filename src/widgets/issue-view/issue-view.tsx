"use client";
import { useState } from "react";
import Link from "next/link";
import styled from "styled-components";
import { hasGuide, IssueCard, IssueCardList, IssueLead, IssueQuestion, IssueReading, issueIntro, ShareBar, type Results, type TrendPoint } from "@/entities/issue";
import { Comparison, type Filters } from "./groups";
import { Voice } from "@/features/voice";
import type { Issue, IssueSummary } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { Box, ButtonLink, Disclosure, media, subText } from "@/shared/ui";
import { ResultMap } from "./result-map";
import { OverallOpinion } from "./trend";

/**
 * 의견 화면의 배치. 좁은 화면은 한 줄로 쌓고, 넓은 화면은 지도를 질문 오른쪽 맨 위에 둔다.
 * 목소리 내기(#speak)와 지도는 다른 조각이 그리므로 여기서 자리만 정한다.
 */
const Body = styled.div`
  overflow-wrap:anywhere; display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-8); align-items:start;
  & > [data-full], & > #speak { grid-column:1/-1 }
  & > section[aria-label="지도"] { container-type:inline-size }
  ${media.wide} {
    grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:28px var(--space-10);
    &[data-map] { grid-template-rows:auto auto 1fr }
    &[data-map] > [data-overview], &[data-map] > #speak, &[data-map] > [data-breakdown] { grid-column:1 }
    &[data-map] > section[aria-label="지도"] { grid-column:2; grid-row:1/span 3 }
  }
`;
const Overview = styled.div`
  min-width:0;
`;
const Crumb = styled.nav`
  display:flex; flex-wrap:wrap; gap:0 var(--space-2); align-items:center; font-size:var(--text-sm); color:var(--sub);
  a { display:inline-flex; align-items:center; min-height:var(--tap) }
`;
const Intro = styled.p`
  margin:14px 0 var(--space-1); line-height:1.65; color:var(--sub); max-width:44rem; text-wrap:pretty;
`;
const GuideLink = styled(Link)`
  display:inline-flex; gap:var(--space-2); align-items:center; min-height:var(--tap); max-width:100%;
  margin-top:var(--space-3); padding:var(--space-2) var(--space-3);
  background:var(--soft); border-radius:var(--radius-control); font-size:var(--text-md); font-weight:500; text-decoration:none;
  svg { flex:none }
  &:hover { background:var(--hover) }
`;
const Breakdown = styled.div`
  display:flex; flex-direction:column; gap:var(--space-8); min-width:0; container-type:inline-size;
  p { ${subText} margin-top:var(--space-2) }
`;
const Shares = styled.div`
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin-top:14px; font-size:var(--text-base);
  span::before { content:""; display:inline-block; width:.65em; height:.65em; margin-right:6px; border-radius:50%; background:var(--yes) }
  [data-no]::before { background:var(--no) }
  [data-unsure]::before { background:var(--line); box-shadow:inset 0 0 0 1px var(--field) }
  b { display:block; font-size:var(--text-2xl) }
  @container (max-width:19rem) {
    grid-template-columns:1fr;
    span { display:flex; align-items:center }
    b { margin-left:auto; font-size:var(--text-lg) }
  }
`;
export function IssueView({ issue, results, trend, related, home = false }: { issue: Issue; results: Results; trend?: TrendPoint[]; related: IssueSummary[]; home?: boolean }) {
  const [filters, setFilters] = useState<Filters>({});
  const [district, setDistrict] = useState<string>();
  const { share } = results;
  const intro = issueIntro(issue.background);
  const path = `/issues/${issue.slug}`;
  return (
    <Body data-map={share ? "" : undefined}>
      <Overview data-full data-overview>
        {related.length > 0 && <Crumb aria-label="위치"><Link href="/issues">모든 이슈</Link><Link href={`/topics/${issue.topic}`}>{TOPICS[issue.topic]}</Link></Crumb>}
        <IssueQuestion as={home ? "h2" : "h1"}>{home ? <Link href={path}>{issue.question}</Link> : issue.question}</IssueQuestion>
        {!home && intro && <Intro>{intro}</Intro>}
        {hasGuide(issue) ? (
          <GuideLink href={`${path}/guide`}>
            <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M4 2h8l4 4v12H4z M12 2v5h4 M7 10h6 M7 13h4" />
            </svg>
            배경과 찬반 근거 보기
            <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="m6 3 5 5-5 5" /></svg>
          </GuideLink>
        ) : issue.background && (
          <Disclosure>
            <summary>배경과 출처 보기</summary>
            <IssueLead>{issue.background}</IssueLead>
            <IssueReading issue={issue} />
          </Disclosure>
        )}
      </Overview>
      <Voice issue={issue.id} />
      {share ? (
        <Breakdown data-breakdown>
          <OverallOpinion points={trend}>
            <p>{results.n?.toLocaleString("ko-KR")}명 이상이 참여했어요.</p>
            <ShareBar share={share} />
            <Shares>
              <span>찬성 <b>{share.yes}%</b></span>
              <span data-no>반대 <b>{share.no}%</b></span>
              <span data-unsure>잘 모르겠음 <b>{share.unsure}%</b></span>
            </Shares>
          </OverallOpinion>
          {home ? <ButtonLink href={`${path}#groups`}>집단별 의견 보기</ButtonLink> : !district && (
            <Comparison results={results} filters={filters} />
          )}
        </Breakdown>
      ) : (
        <Box data-full><h2>전체 의견</h2><p>30명이 모이면 전체 의견을 보여드려요. 이슈 공개 다음 날부터 100명 이상 모이면 나이대와 성별도 비교할 수 있어요.</p></Box>
      )}
      {share && <ResultMap results={results.districts} data={results.demographics} filters={filters} setFilters={setFilters} selected={district} setSelected={setDistrict} />}
      {related.length > 0 && (
        <section data-full><h2>함께 볼 이슈</h2><IssueCardList>{related.map((i) => <li key={i.id}><IssueCard issue={i} /></li>)}</IssueCardList></section>
      )}
    </Body>
  );
}
