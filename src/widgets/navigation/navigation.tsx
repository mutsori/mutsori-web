"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import styled, { css } from "styled-components";
import { DiagnosisMark } from "@/entities/leaning";
import { useMe } from "@/entities/me";
import { SITE_NAME, TOPIC_KEYS, TOPICS, type Topic } from "@/shared/config";
import { ButtonLink, CheckIcon, Drawer, Field, IconButton, Input, media, ThemePicker } from "@/shared/ui";

const Top = styled.header`
  display:flex; justify-content:space-between; align-items:center; padding:calc(6px + env(safe-area-inset-top)) calc(var(--space-2) + env(safe-area-inset-right)) 6px var(--space-4); border-bottom:1px solid var(--divider);
  ${media.desktop} { display:none }
`;
const Brand = styled(Link)`
  display:inline-flex; align-items:center; min-height:var(--tap); font-size:var(--text-brand); font-weight:700; text-decoration:none; align-self:flex-start;
`;
const rows = css`
  [data-row] {
    display:flex; align-items:center; justify-content:flex-start; gap:var(--space-3);
    min-height:var(--tap); padding:var(--space-2) var(--space-3); border-radius:var(--radius-control);
    text-decoration:none;
    &:hover { background:var(--hover) }
    &[aria-current] { background:var(--selected); color:var(--on-selected) }
  }
  [data-glyph] { flex:none }
  [data-row] > span { flex:1; min-width:0 }
  [data-topic] { padding-left:var(--space-3) }
  [data-login] { background:var(--surface); box-shadow:inset 0 0 0 1px var(--line); font-weight:500 }
`;
const Side = styled.aside`
  display:none;
  ${media.desktop} {
    position:relative; z-index:3; display:block; min-width:0; background:var(--soft);
    ${Brand} { font-size:min(var(--text-brand-wide),var(--space-8)); line-height:1.3; padding-left:var(--space-2); white-space:nowrap }
    [data-rail] { display:none }
    ${rows}
    [data-row] { position:relative }
    [data-rail], [data-toggle] {
      position:relative; align-items:center; min-height:var(--tap); padding:0 var(--space-3);
      border:0; border-radius:var(--radius-control); text-decoration:none;
      &:hover { background:var(--hover) }
      &[aria-current] { background:var(--selected); color:var(--on-selected) }
    }
    button[data-toggle] { display:flex; background:none; width:var(--tap); position:absolute; right:0; top:0 }
    [data-head] { display:flex; position:relative; min-height:var(--tap); padding-bottom:0 }
    [data-row] > span { flex:none; width:188px }
    [data-topic] { white-space:nowrap }
    @media (prefers-reduced-motion:no-preference) {
      html[data-sidebar-motion] & [data-head] { transition:padding-bottom .4s var(--menu-ease) }
      html[data-sidebar-motion] & button[data-toggle] { transition:top .4s var(--menu-ease) }
      html[data-sidebar-motion] & [data-toggle] line { transition:transform .4s var(--menu-ease) }
      html[data-sidebar-motion] & [data-row] span { transition:opacity .14s ease-out }
    }
    html[data-sidebar=closed] & {
      [data-head] { padding-bottom:var(--tap) }
      button[data-toggle] { top:var(--tap) }
      [data-toggle] line { transform:translateX(6px) }
      [data-expanded], ${Brand} span { display:none }
      [data-rail] { display:flex }
      [data-topic] { color:transparent; background:linear-gradient(var(--line),var(--line)) center / 60% 1px no-repeat }
      [data-row] > span { position:absolute; left:var(--tap); opacity:0; pointer-events:none }
      [data-bottom] [data-row] > span { position:static }
      [data-joined]::before {
        content:""; position:absolute; top:var(--space-1); right:var(--space-1);
        width:6px; height:6px; background:currentColor; border-radius:50%;
      }
      :is([data-row],[data-rail],[data-toggle],${Brand}):is(:hover,:focus-visible,:has(input:focus-visible))::after {
        content:attr(aria-label); position:fixed; left:var(--sidebar); z-index:1; pointer-events:none;
        max-width:min(24rem,70vw); white-space:normal; font-size:var(--text-sm); font-weight:500;
        color:var(--surface); background:var(--ink); padding:var(--space-2) var(--space-3);
        border-radius:var(--radius-control); box-shadow:var(--shadow-floating);
      }
      [data-tip][data-row]:is(:hover,:has(input:focus-visible))::after { content:attr(data-tip) }
      [data-tip][data-row]:has(input[aria-expanded=true])::after { display:none }
    }
  }
`;
const PanelBox = styled.div`
  display:flex; flex-direction:column; gap:var(--space-4); min-height:100%;
  dialog & {
    ${rows}
    @media (max-height:420px) { gap:var(--space-2) }
    [data-bottom] { padding-top:var(--space-3) }
    button[data-pointer]:focus-visible { outline:none }
  }
  & > *, #desktop-menu > *, [data-expanded] > * { flex-shrink:0 }
  nav { display:flex; flex-direction:column; gap:var(--space-4) }
  /* 주제 이름은 본문의 h1보다 앞에 나오므로 제목으로 두지 않는다. */
  [data-topic] { margin-bottom:var(--space-1); font-size:var(--text-sm); font-weight:500; line-height:1.4; color:var(--sub) }
  ul { list-style:none; padding:0 }
  ${media.desktop} {
    ${Side} & { position:sticky; top:0; height:calc(100dvh - var(--banner-height, 0px)); min-height:0; overflow:auto; overflow-x:hidden; padding:var(--space-5) 14px var(--space-8); scroll-padding:var(--space-2) }
  }
`;
const MenuGroup = styled.div`
  display:contents;
`;
const IssueLink = styled(Link)`
  font-weight:500; overflow-wrap:anywhere;
  > span { display:flex; align-items:center; justify-content:space-between; gap:var(--space-1) }
  > span svg { flex:none; width:16px; height:16px }
  small { flex:none; font-size:var(--text-xs); font-weight:400 }
`;
const Account = styled.div`
  display:flex; flex-direction:column; border-top:1px solid var(--line); padding-top:var(--space-2);
  a { display:flex; align-items:center; min-height:var(--tap); text-decoration:none }
  a svg:not([data-glyph]) { margin-left:6px }
  &[data-bottom] { margin-top:auto; gap:var(--space-1) }
  &[data-bottom] a span { display:flex; align-items:center }
`;
const DrawerHead = styled.div`
  display:flex; justify-content:space-between; align-items:center; padding-left:var(--space-3); font-size:var(--text-brand); font-weight:700;
`;

export type NavIssue = { id: number; slug: string; topic: Topic; short_title: string; question: string; is_example: boolean };

const paths = {
  issue: "M4 4h16v13H9l-5 4z M8 9h8M8 13h5",
  board: "M5 3h14v18H5z M9 8h6M9 12h6M9 16h3",
  leaning: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M16 8l-2 6-6 2 2-6z",
  profile: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0",
  login: "M14 3h6v18h-6 M3 12h12m-5-5 5 5-5 5",
  theme: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 3v18",
};
function Glyph({ name }: { name: keyof typeof paths }) {
  return <svg {...icon} data-glyph width="20" height="20" strokeWidth="1.7" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Panel({ issues, desktop = false }: { issues: NavIssue[]; desktop?: boolean }) {
  const [term, setTerm] = useState("");
  const path = usePathname();
  const { me } = useMe();
  /* 사이드바와 서랍이 함께 그려지므로 주제 이름의 id가 겹치지 않게 한다. */
  const id = useId();
  const many = desktop && issues.length !== 1;
  const joined = issues.some(i => me?.voices[i.id]);
  function item(href: string, name: keyof typeof paths, label: string) {
    return <Link replace={!desktop} href={href} rel={name === "login" ? "nofollow" : undefined} data-row data-login={name === "login" || undefined}
      aria-current={path === href || (name === "board" && path.startsWith("/board")) ? "page" : undefined} aria-label={label}>
      <Glyph name={name} /><span>{label}{name === "profile" && me?.diagnosis && <DiagnosisMark />}</span>
    </Link>;
  }
  const found = issues.filter((i) => `${i.short_title} ${i.question}`.includes(term.trim()));
  return (
    <>
      {many && <Link data-rail href="/issues" aria-label={joined ? "이슈 목록 · 참여함" : "이슈 목록"}
        data-joined={joined || undefined} aria-current={path.startsWith("/issues") ? "page" : undefined}><Glyph name="issue" /></Link>}
      <MenuGroup data-expanded={many || undefined}>
        {issues.length > 1 && <Field>이슈 찾기<Input type="search" value={term} onChange={(e) => setTerm(e.target.value)} /></Field>}
        <nav aria-label="이슈 목록">
          {TOPIC_KEYS.map((topic) => {
            const items = found.filter((i) => i.topic === topic);
            return items.length > 0 && (
              <div key={topic}>
                <p data-topic id={`${id}${topic}`}>{TOPICS[topic]}</p>
                <ul aria-labelledby={`${id}${topic}`}>
                  {items.map((i) => {
                    const href = `/issues/${i.slug}`;
                    const participated = !!me?.voices[i.id];
                    const status = participated ? "참여함" : i.is_example ? "예시" : "";

                    return (
                      <li key={i.id}>
                        <IssueLink replace={!desktop} href={href} aria-current={path === href ? "page" : undefined}
                          data-row data-joined={participated || undefined}
                          aria-label={`${i.short_title} ${status}`.trim()}>
                          <Glyph name="issue" />
                          <span>{i.short_title}{participated ? <CheckIcon /> : i.is_example && <small>예시</small>}</span>
                        </IssueLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {found.length === 0 && <p>찾는 이슈가 없어요.</p>}
        </nav>
        {issues.length > 1 && <ButtonLink replace={!desktop} href="/issues">모든 이슈 {issues.length}개 보기</ButtonLink>}
      </MenuGroup>
      <Account>
        {item("/board", "board", "이슈 게시판")}
        {item("/leaning", "leaning", "성향 진단하기")}
      </Account>
      <Account data-bottom>
        <ThemePicker icon={<Glyph name="theme" />} />
        {me ? item("/me", "profile", "내 프로필") : item(`/login?next=${encodeURIComponent(path)}`, "login", "로그인")}
      </Account>
    </>
  );
}

export function Sidebar({ issues }: { issues: NavIssue[] }) {
  const [closed, setClosed] = useState(false);
  useEffect(() => setClosed(document.documentElement.dataset.sidebar === "closed"), []);
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.sidebar !== "closed";
    root.dataset.sidebarMotion = "";
    root.dataset.sidebar = next ? "closed" : "open";
    setClosed(next);
    try { localStorage.setItem("mutsori-sidebar", root.dataset.sidebar); } catch { /* 현재 탭에서만 적용 */ }
  }
  return (
    <Side>
      <PanelBox>
        <div data-head>
          <Brand href="/" aria-label={SITE_NAME}>{SITE_NAME[0]}<span>{SITE_NAME.slice(1)}</span></Brand>
          <button type="button" data-toggle aria-controls="desktop-menu" aria-expanded={!closed}
            aria-label={closed ? "메뉴 펴기" : "메뉴 접기"} onClick={toggle}>
            <svg {...icon} width="20" height="20" strokeWidth="1.7">
              <rect x="2" y="4" width="20" height="16" rx="3" /><line x1="9" y1="4" x2="9" y2="20" />
            </svg>
          </button>
        </div>
        <MenuGroup id="desktop-menu"><Panel issues={issues} desktop /></MenuGroup>
      </PanelBox>
    </Side>
  );
}

const icon = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", "aria-hidden": true } as const;

export function MobileHeader({ issues }: { issues: NavIssue[] }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = drawer.current!;
    const desktop = matchMedia("(min-width:900px)");
    const dismiss = () => dialog.close();
    window.addEventListener("popstate", dismiss);
    desktop.addEventListener("change", dismiss);
    return () => {
      window.removeEventListener("popstate", dismiss);
      desktop.removeEventListener("change", dismiss);
    };
  }, []);
  useEffect(() => { drawer.current?.close(); }, [path]);
  function open(pointer: boolean, top: number) {
    const dialog = drawer.current!;
    dialog.style.setProperty("--drawer-top", Math.max(0, top) + "px");
    document.documentElement.style.setProperty("--drawer-gutter", (innerWidth - document.documentElement.clientWidth) + "px");
    closeButton.current?.toggleAttribute("data-pointer", pointer);
    // 메뉴 링크는 서랍의 기록을 대체해 돌아올 때 같은 화면이 두 번 나오지 않는다.
    if (!history.state?.drawer) history.pushState({ drawer: true }, "");
    dialog.showModal();
  }
  return (
    <Top>
      <Brand href="/">{SITE_NAME}</Brand>
      <IconButton type="button" aria-label="메뉴 열기" aria-haspopup="dialog" onClick={event => open(event.detail !== 0, event.currentTarget.getBoundingClientRect().top)}>
        <svg {...icon}><path d="M3 6h18M3 12h18M3 18h18" /></svg>
      </IconButton>
      <Drawer ref={drawer} data-drawer aria-label="메뉴"
        onKeyDown={() => closeButton.current?.removeAttribute("data-pointer")}
        onCancel={event => {
          const list = event.currentTarget.querySelector<HTMLInputElement>('input[aria-expanded="true"]');
          if (list) { event.preventDefault(); list.blur(); list.focus(); }
        }}
        onClose={event => {
          if (!event.currentTarget.open && history.state?.drawer) history.back();
        }}
        onClick={event => {
          const dialog = event.currentTarget;
          if ((event.target as Element).closest("a")) {
            history.replaceState({}, "");
            dialog.close();
          } else if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dialog.close();
        }}>
        <PanelBox>
          <DrawerHead>{SITE_NAME}
            <IconButton ref={closeButton} type="button" aria-label="메뉴 닫기" onClick={() => drawer.current?.close()}><svg {...icon}><path d="M5 5l14 14M19 5L5 19" /></svg></IconButton>
          </DrawerHead>
          <Panel issues={issues} />
        </PanelBox>
      </Drawer>
    </Top>
  );
}
