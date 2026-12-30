"use client";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import styled from "styled-components";
import { ISSUE_LIKES, STANCES, type Stance } from "./model";

const MINUTE = 60_000;
const tick = (run: () => void) => { const timer = setInterval(run, MINUTE); return () => clearInterval(timer); };
const dayText = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });
const yearText = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" });

/** 지난 시간을 짧게 적는다. 일주일이 지나면 날짜로 적는다. */
export function ago(at: number, now: number) {
  const minutes = Math.floor((now - at) / MINUTE);
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / (60 * 24))}일 전`;
  return (now - at > 300 * 24 * 60 * MINUTE ? yearText : dayText).format(at);
}

/** 서버가 만든 화면은 날짜로 적고, 브라우저에서 지난 시간으로 바꾼다. 저장해 둔 화면이 옛 시각으로 "3분 전"이라 적지 않게 하려는 것이다. */
export function TimeAgo({ at }: { at: number }) {
  const now = useSyncExternalStore(tick, () => Math.floor(Date.now() / MINUTE) * MINUTE, () => 0);
  return <time dateTime={new Date(at).toISOString()}>{now ? ago(at, now) : dayText.format(at)}</time>;
}

const Path = styled.p`
  color:var(--sub); font-size:var(--text-sm);
  a { display:inline-flex; align-items:center; min-height:var(--tap); color:var(--ink); font-weight:700; text-underline-offset:3px }
`;
/** 이 글이 찬반 이슈가 되기까지. 공개 이슈가 되었으면 그 이슈로 보낸다. */
export function IssuePath({ likes, issue }: { likes: number; issue?: string }) {
  if (issue) return <Path data-issue>찬반 이슈가 됐어요. <Link href={`/issues/${issue}`} prefetch={false}>목소리 내러 가기</Link></Path>;
  const left = ISSUE_LIKES - likes;
  return <Path data-issue>{left > 0 ? `${left}명 더 공감하면 찬반 이슈로 올릴지 검토해요.` : "공감이 모여 찬반 이슈로 올릴지 검토하고 있어요."}</Path>;
}

/** 화면에는 보이지 않고 화면 낭독기만 읽는 글. */
export const SrOnly = styled.span`
  position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap;
`;
const Mark = styled.span`
  --c:var(--unsure);
  display:inline-flex; align-items:center; gap:6px; padding:2px var(--space-2); border:1px solid var(--c); border-radius:var(--radius-pill);
  font-size:var(--text-sm); font-weight:500; white-space:nowrap;
  &::before { content:""; width:8px; height:8px; border-radius:50%; background:var(--c) }
  &[data-stance="1"] { --c:var(--yes) }
  &[data-stance="2"] { --c:var(--no) }
  /* 색에만 기대지 않게 반대는 네모, 잘 모르겠음은 빈 동그라미로 모양도 달리한다. */
  &[data-stance="2"]::before { border-radius:1px }
  &[data-stance="3"]::before { background:none; box-shadow:inset 0 0 0 2px var(--c) }
`;
/** 쓴 사람이 켰을 때만 보이는 의견. 이름을 함께 적어 색만으로 가르지 않는다. */
export function StanceTag({ stance }: { stance: Stance | null }) {
  return stance && <Mark data-stance={stance}><span><SrOnly>쓴 사람의 의견: </SrOnly>{STANCES[stance]}</span></Mark>;
}
