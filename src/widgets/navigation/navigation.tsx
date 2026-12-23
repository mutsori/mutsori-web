"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import { DiagnosisMark } from "@/entities/leaning";
import { useMe } from "@/entities/me";
import { SITE_NAME, TOPIC_KEYS, TOPICS, type Topic } from "@/shared/config";
import { ButtonLink, Drawer, Field, IconButton, Input, media, ThemePicker } from "@/shared/ui";

const Top = styled.header`
  display:flex; justify-content:space-between; align-items:center; padding:6px var(--space-2) 6px var(--space-4); border-bottom:1px solid var(--divider);
  ${media.desktop} { display:none }
`;
const Brand = styled(Link)`
  display:inline-flex; align-items:center; min-height:var(--tap); font-size:var(--text-brand); font-weight:700; text-decoration:none; align-self:flex-start;
`;
const Side = styled.aside`
  display:none;
  ${media.desktop} {
    display:block; min-width:0; background:var(--soft);
    ${Brand} { font-size:var(--text-brand-wide) }
  }
`;
const PanelBox = styled.div`
  display:flex; flex-direction:column; gap:18px;
  & > * { flex-shrink:0 }
  nav { display:flex; flex-direction:column; gap:var(--space-4) }
  /* 주제 이름은 본문의 h1보다 앞에 나오므로 제목으로 두지 않는다. */
  [data-topic] { margin-bottom:var(--space-1); font-size:var(--text-sm); font-weight:500; line-height:1.4; color:var(--sub) }
  ul { list-style:none; padding:0 }
  ${media.desktop} {
    ${Side} & { position:sticky; top:0; max-height:calc(100dvh - var(--banner-height, 0px)); overflow-y:auto; padding:var(--space-5) var(--space-4) var(--space-8); scroll-padding:var(--space-2) }
  }
`;
const IssueLink = styled(Link)`
  display:flex; justify-content:space-between; align-items:center; gap:var(--space-2); min-height:var(--tap); padding:var(--space-2) var(--space-3);
  border-radius:var(--radius-control); text-decoration:none; font-weight:500; overflow-wrap:anywhere;
  small { flex:none; font-size:var(--text-xs); font-weight:400 }
  &:hover { background:var(--hover) }
  &[aria-current] { background:var(--selected); color:var(--on-selected) }
`;
const Account = styled.div`
  display:flex; flex-direction:column; border-top:1px solid var(--line); padding-top:var(--space-2);
  a { display:flex; align-items:center; min-height:var(--tap); text-decoration:none }
  a svg { margin-left:6px }
`;
const DrawerHead = styled.div`
  display:flex; justify-content:space-between; align-items:center; margin-right:calc(-1 * var(--space-2)); font-size:var(--text-xl); font-weight:700;
`;

export type NavIssue = { id: number; slug: string; topic: Topic; short_title: string; question: string; is_example: boolean };

function Panel({ issues }: { issues: NavIssue[] }) {
  const [term, setTerm] = useState("");
  const path = usePathname();
  const { me } = useMe();
  /* 사이드바와 서랍이 함께 그려지므로 주제 이름의 id가 겹치지 않게 한다. */
  const id = useId();
  const found = issues.filter((i) => `${i.short_title} ${i.question}`.includes(term.trim()));
  return (
    <>
      {issues.length > 1 && <Field>이슈 찾기<Input type="search" value={term} onChange={(e) => setTerm(e.target.value)} /></Field>}
      <nav aria-label="이슈 목록">
        {TOPIC_KEYS.map((topic) => {
          const items = found.filter((i) => i.topic === topic);
          return items.length > 0 && (
            <div key={topic}>
              <p data-topic id={`${id}${topic}`}>{TOPICS[topic]}</p>
              <ul aria-labelledby={`${id}${topic}`}>
                {items.map((i) => (
                  <li key={i.id}>
                    <IssueLink href={`/issues/${i.slug}`} aria-current={path === `/issues/${i.slug}` ? "page" : undefined}>
                      {i.short_title}<small>{me?.voices[i.id] ? "참여함" : i.is_example ? "예시" : ""}</small>
                    </IssueLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {found.length === 0 && <p>찾는 이슈가 없어요.</p>}
      </nav>
      {issues.length > 1 && <ButtonLink href="/issues">모든 이슈 {issues.length}개 보기</ButtonLink>}
      <Account>
        <Link href="/leaning">성향 진단하기</Link>
        {me ? <Link href="/me">내 프로필{me.diagnosis && <DiagnosisMark />}</Link> : <Link href={`/login?next=${encodeURIComponent(path)}`} rel="nofollow">로그인</Link>}
      </Account>
      <ThemePicker />
      {/* 로그인 정보가 온 뒤에 나타나므로 맨 아래에 두어 다른 것을 밀지 않게 한다. */}
      {me?.admin && <Account><Link href="/admin">이슈 관리</Link></Account>}
    </>
  );
}

export function Sidebar({ issues }: { issues: NavIssue[] }) {
  return <Side><PanelBox><Brand href="/">{SITE_NAME}</Brand><Panel issues={issues} /></PanelBox></Side>;
}

const icon = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", "aria-hidden": true } as const;

export function MobileHeader({ issues }: { issues: NavIssue[] }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => { drawer.current?.close(); }, [path]);
  return (
    <Top>
      <Brand href="/">{SITE_NAME}</Brand>
      <IconButton type="button" aria-label="메뉴 열기" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
        <svg {...icon}><path d="M3 6h18M3 12h18M3 18h18" /></svg>
      </IconButton>
      <Drawer ref={drawer} aria-label="이슈 메뉴"
        onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) drawer.current?.close(); }}>
        <PanelBox>
          <DrawerHead>이슈
            <IconButton type="button" aria-label="메뉴 닫기" onClick={() => drawer.current?.close()}><svg {...icon}><path d="M5 5l14 14M19 5L5 19" /></svg></IconButton>
          </DrawerHead>
          <Panel issues={issues} />
        </PanelBox>
      </Drawer>
    </Top>
  );
}
