"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import styled from "styled-components";
import { hasGuide, IssueCard, IssueCardList, IssueLead, IssueQuestion, IssueReading, issueIntro, ShareBar, useResults, withVoice, type DatedResults, type Results, type TrendPoint } from "@/entities/issue";
import { Comparison } from "./groups";
import { useUnsentVoice, Voice } from "@/features/voice";
import type { Issue, IssueSummary } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { koreanDay } from "@/shared/lib/age";
import { Button, ButtonLink, Disclosure, subText } from "@/shared/ui";
import { Columns, Frame, Lead, Left } from "./layout";
import { MapPreview, OpinionPreview } from "./preview";
import { ResultMap } from "./result-map";
import { OverallOpinion } from "./trend";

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
const GroupsBox = styled.div`
  /* 바로 아래 기준 단추가 검게 채워지므로 여닫는 단추까지 채우지 않는다. */
  > button[aria-expanded=true] { background:var(--surface); color:var(--ink) }
  > div { margin-top:var(--space-5) }
`;
/** 전국 의견의 집단별 비교. 지도에서 고른 지역과 필터는 여기에 걸리지 않는다. 한 화면에 정보가 몰리지 않게 접어 두고, 홈의 링크(#groups)로 오면 펼친 채로 보여 준다. */
function Groups({ results }: { results: Results }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const arriving = useRef(false);
  useEffect(() => {
    const arrive = () => { if (location.hash === "#groups") { arriving.current = true; setOpen(true); } };
    arrive();
    addEventListener("hashchange", arrive);
    return () => removeEventListener("hashchange", arrive);
  }, []);
  useEffect(() => {
    if (!open || !arriving.current) return;
    arriving.current = false;
    box.current?.scrollIntoView();
  }, [open]);
  return (
    <GroupsBox id="groups" ref={box}>
      <Button type="button" data-wide aria-expanded={open} aria-controls="groups-panel" onClick={() => setOpen(!open)}>{open ? "집단별 의견 접기" : "집단별 의견 보기"}</Button>
      <div id="groups-panel" hidden={!open}>{open && <Comparison results={results} />}</div>
    </GroupsBox>
  );
}

/** lead는 질문 위에 놓는 안내 줄이다. */
export function IssueView({ issue, results: rendered, trend, related, lead, home = false }: { issue: Issue; results: DatedResults; trend?: TrendPoint[]; related: IssueSummary[]; lead?: ReactNode; home?: boolean }) {
  const results = useResults(issue.id, rendered);
  const { share } = results;
  /* 아직 보내지 않은 내 의견은 전체 의견의 인원, 막대, 세 비율에만 더해 그린다. 지도, 집단별 의견, 추이는 받은 결과 그대로다. */
  const unsent = useUnsentVoice(issue.id);
  const overall = unsent ? withVoice(results, unsent) : results;
  // 다시 받은 결과가 있으면 추이의 오늘 점도 그 값으로 그린다. 현재 탭과 숫자가 어긋나지 않게 하려는 것이다.
  const today = results !== rendered && share && results.n && trend?.at(-1)?.day === koreanDay(new Date()) && { day: trend.at(-1)!.day, n: results.n, share };
  const points = today ? [...trend!.slice(0, -1), today] : trend;
  const intro = issueIntro(issue.background);
  const path = `/issues/${issue.slug}`;
  return (
    <Frame data-issue-frame>
      {lead && <Lead>{lead}</Lead>}
      <Columns>
        <Left>
          <div>
            {related.length > 0 && <Crumb aria-label="위치"><Link href="/issues">모든 이슈</Link><Link href={`/topics/${issue.topic}`}>{TOPICS[issue.topic]}</Link></Crumb>}
            <IssueQuestion>{home ? <Link href={path}>{issue.question}</Link> : issue.question}</IssueQuestion>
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
          </div>
          <Voice issue={issue.id} />
          <Breakdown>
            <OverallOpinion points={points} preview={!overall.share} trendPreview={!share}>
              {overall.share ? <>
                <p>{unsent ? "내 의견까지 더하면 " : ""}전국에서 {overall.n?.toLocaleString("ko-KR")}명이{unsent ? "에요." : " 참여했어요."}</p>
                <ShareBar share={overall.share} />
                <Shares>
                  <span>찬성 <b>{overall.share.yes}%</b></span>
                  <span data-no>반대 <b>{overall.share.no}%</b></span>
                  <span data-unsure>잘 모르겠음 <b>{overall.share.unsure}%</b></span>
                </Shares>
              </> : <OpinionPreview />}
            </OverallOpinion>
            {share && (home ? <ButtonLink href={`${path}#groups`}>집단별 의견 보기</ButtonLink> : <Groups results={results} />)}
          </Breakdown>
        </Left>
        {share ? <ResultMap results={results.districts} data={results.demographics} /> : <MapPreview />}
        {related.length > 0 && (
          <section data-full><h2>함께 볼 이슈</h2><IssueCardList>{related.map((i) => <li key={i.id}><IssueCard issue={i} /></li>)}</IssueCardList></section>
        )}
      </Columns>
    </Frame>
  );
}
