"use client";
import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore, type MouseEvent } from "react";
import styled from "styled-components";
import { useGraph, type GraphNode, type GraphSize } from "@/entities/board";
import { Button, ButtonLink, media, Modal, Sub, TextButton } from "@/shared/ui";
import type { Mode } from "./engine";
import { nodeHref, type Published } from "./published";

/* 그리는 코드는 목록이 보인 뒤에 따로 받는다. 받는 동안에도 틀의 높이가 같아 화면이 밀리지 않는다. */
const GalaxyCanvas = dynamic(() => import("./canvas"), { ssr: false });

const KEY = "mutsori-galaxy";
const root = () => document.documentElement;
const listen = (run: () => void) => { window.addEventListener(KEY, run); return () => window.removeEventListener(KEY, run); };
/**
 * 그래프를 접었는지. 이 브라우저에 기억하고, 첫 화면을 그리기 전에 html에 적어 둔다(_app/layout.tsx).
 * 접힌 모양은 CSS가 html의 값을 보고 정하므로 서버가 만든 화면과 어긋나지 않는다.
 */
export function useGalaxyFold() {
  const folded = useSyncExternalStore(listen, () => root().dataset.galaxy === "closed", () => false);
  function fold(next: boolean) {
    if (next) root().dataset.galaxy = "closed"; else delete root().dataset.galaxy;
    try { localStorage.setItem(KEY, next ? "closed" : "open"); } catch { /* 현재 탭에서만 적용 */ }
    window.dispatchEvent(new Event(KEY));
  }
  return [folded, fold] as const;
}
/** 접었을 때의 모양을 정할 때 쓰는 선택자. */
export const galaxyFolded = "html[data-galaxy=closed] &";

const Panel = styled.section`
  --surface:#151c28; --soft:#232c3b; --ink:#f0f4f9; --sub:#bbc6d4; --divider:#364051;
  color-scheme:dark; color:var(--ink);
  min-width:0; border:1px solid var(--divider); border-radius:16px; background:var(--galaxy-panel);
  ${galaxyFolded} { display:none }
  ${media.phone} { border-radius:12px }
`;
const Bar = styled.div`
  display:flex; align-items:center; justify-content:space-between; gap:var(--space-2); padding:var(--space-3) var(--space-4) 0;
  [data-mode] { display:inline-flex; padding:3px; border-radius:9px; background:var(--soft) }
  [data-mode] button { min-width:60px; min-height:38px; padding:0 var(--space-3); border:0; border-radius:7px; background:none; font-size:var(--text-sm) }
  [data-mode] [aria-pressed=true] { background:var(--surface); box-shadow:0 0 0 1px var(--divider); font-weight:700 }
  [data-legend] { display:flex; gap:var(--space-3); color:var(--sub); font-size:var(--text-sm); white-space:nowrap }
  [data-legend] span { display:flex; align-items:center; gap:5px }
  ${media.phone} { padding:10px 10px 0; [data-legend] { gap:10px } }
`;
const Stage = styled.div`
  position:relative; height:clamp(344px,35vw,446px);
  /* 목록 위에 놓일 때는 낮게 둔다. 폭은 화면이 아니라 게시판 틀을 본다. */
  @container board (max-width:859px) { height:320px }
  ${media.phone} { height:clamp(232px,64vw,290px) }
  [data-note] {
    position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
    gap:var(--space-1); padding:var(--space-4); text-align:center; pointer-events:none;
    background:radial-gradient(ellipse 42% 20%,var(--galaxy-panel) 10%,transparent);
  }
  [data-note] > p { color:var(--galaxy-ink); text-shadow:0 1px 4px var(--galaxy-panel) }
  [data-note] button { pointer-events:auto }
`;
/* 그리는 코드와 자료를 받아 첫 장면을 그릴 때까지 보인다. 금방 끝나면 깜빡이지 않게 조금 늦게 나타난다. */
const Loading = styled.div`
  position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:var(--space-3);
  background:var(--galaxy-panel); color:var(--sub); font-size:var(--text-sm); pointer-events:none;
  @keyframes galaxy-wait { from { color:transparent } }
  @keyframes galaxy-orbit { to { transform:rotate(1turn) } }
  animation:galaxy-wait .2s .25s backwards;
  i { width:44px; height:44px; border-radius:50%; animation:galaxy-orbit 1.1s linear infinite, galaxy-fade .2s .25s backwards;
    background:conic-gradient(transparent 25%,#a9c8ff); mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2px)) }
  @keyframes galaxy-fade { from { opacity:0 } }
  @media (prefers-reduced-motion:reduce) { i { animation:none } }
`;
const Caption = styled.a`
  display:flex; align-items:center; gap:10px; height:62px; padding:0 18px; border-top:1px solid var(--divider); border-radius:0 0 16px 16px;
  background:var(--surface); text-decoration:none;
  strong { flex:1; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
  span { flex:none; color:var(--sub); font-size:var(--text-sm); font-variant-numeric:tabular-nums }
  &:not([href]) { visibility:hidden }
  @media (hover:hover) { &:hover strong { text-decoration:underline; text-underline-offset:4px } }
  ${media.phone} { height:48px; padding:0 var(--space-3); border-radius:0 0 12px 12px; gap:var(--space-2) }
`;

const Actions = styled.div`
  display:grid; grid-template-columns:1fr 1fr; gap:var(--space-2); margin-top:var(--space-5);
`;

const plain = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

type Props = {
  published: Published; initiallyEmpty: boolean;
  tag: string;
  /** 목록에서 가리킨 글. 그래프에 없으면 그래프가 고른 글을 그대로 둔다. */
  active: string | null;
  onActive: (id: string) => void;
  onOpen: (node: GraphNode, source: HTMLElement | null) => void;
  /** 글을 읽는 동안에는 마우스가 지나가도 고른 글을 바꾸지 않는다. */
  reading: boolean;
};
/**
 * 글 사이의 연결을 보여 주는 그래프. 최근 글과 공감 많은 글을 섞어 PC는 120개, 휴대폰은 40개까지 띄운다.
 * 접어 두면 자료도 그리는 코드도 받지 않는다. 모든 글은 옆의 목록에서 읽을 수 있다.
 */
export function Galaxy({ published, initiallyEmpty, tag, active, onActive, onOpen, reading }: Props) {
  const [folded] = useGalaxyFold();
  const [size, setSize] = useState<GraphSize | null>(null);
  const [mode, setMode] = useState<Mode>("galaxy");
  const [ready, setReady] = useState(false);
  /* 이슈는 다른 화면으로 가므로 옮기기 전에 묻는다. 닫히는 동안에도 글이 남게 이슈와 열림을 따로 둔다. */
  const [asked, setAsked] = useState<Published["nodes"][number]>();
  const [asking, setAsking] = useState(false);
  function ask(id: string) {
    setAsked(published.nodes.find((one) => one.id === id));
    setAsking(true);
  }
  // 화면 폭은 브라우저에서만 안다. 알기 전에는 자료를 받지 않는다.
  useEffect(() => {
    const phone = matchMedia("(max-width:540px)");
    const sync = () => setSize(phone.matches ? "phone" : "wide");
    sync();
    phone.addEventListener("change", sync);
    return () => phone.removeEventListener("change", sync);
  }, []);
  const { graph, failed, retry } = useGraph(folded ? null : size, tag);
  const issues = !failed && !tag && published.nodes.length > 0 && (graph ? graph.nodes.length === 0 : initiallyEmpty);
  const data = issues ? published : graph;
  const nodes = data?.nodes;
  // 고른 글이 없으면 공감이 가장 많은 글을 고른 것으로 둔다.
  const picked = nodes?.find((node) => node.id === active) ?? nodes?.find((node) => node.posts?.includes(active ?? ""))
    ?? nodes?.reduce<GraphNode | undefined>((top, node) => (top && top.likes >= node.likes ? top : node), undefined);
  const likes = picked ? `공감 ${picked.likes.toLocaleString("ko-KR")}명` : "";

  return <>
    <Panel aria-label={issues ? "찬반 이슈" : "글 사이의 연결"} data-galaxy-panel>
      <Bar>
        <div data-mode role="group" aria-label={issues ? "이슈 배치" : "글 배치"}>
          <button type="button" aria-pressed={mode === "galaxy"} onClick={() => setMode("galaxy")}>은하</button>
          <button type="button" aria-pressed={mode === "tags"} onClick={() => setMode("tags")}>{issues ? "분야별" : "태그별"}</button>
        </div>
        {issues ? <Sub>찬반 이슈</Sub> : <div data-legend aria-hidden="true">
          <span><svg width="22" height="20" viewBox="0 0 22 20" fill="currentColor" fillOpacity=".22" stroke="currentColor" strokeWidth="1.4"><circle cx="4" cy="13" r="3" /><circle cx="15" cy="10" r="6" /></svg>공감 수</span>
          <span><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round"><path d="M7 16 17 8M7 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M22 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0" /></svg>같은 태그</span>
        </div>}
      </Bar>
      <Stage>
        {!folded && !failed && graph && data && nodes && nodes.length > 0 && (
          <GalaxyCanvas nodes={nodes} issues={issues} colored={data.colored} mode={mode} active={picked?.id ?? null} locked={reading || asking}
            label={issues ? `${picked?.title}, 찬반 이슈 열기` : picked ? `${picked.title}, ${likes}, 글 열기` : "글 사이의 연결"}
            onActive={onActive} onReady={setReady} onOpen={(id) => {
              const node = nodes.find((one) => one.id === id);
              if (!node) return;
              if (issues) ask(id);
              else onOpen(node, null);
            }} />
        )}
        {!failed && !ready && nodes?.length !== 0 && <Loading role="status"><i aria-hidden="true" />은하를 불러오고 있어요</Loading>}
        {failed && <div data-note><p>그래프를 불러오지 못했어요.</p><TextButton type="button" onClick={retry}>다시 불러오기</TextButton></div>}
        {!failed && nodes?.length === 0 && <div data-note><Sub>{tag ? `#${tag} 태그의 글이 아직 없어요.` : "아직 글이 없어요."}</Sub></div>}
      </Stage>
      <Caption href={picked && nodeHref(picked)} onClick={(event) => { if (!picked || !plain(event)) return; event.preventDefault(); if (issues) ask(picked.id); else onOpen(picked, event.currentTarget); }}>
        {picked && <><strong>{picked.title}</strong>{picked.posts && <span>원글 {picked.posts.length}개</span>}<span>{issues ? picked.tags[0] : likes}</span></>}
      </Caption>
    </Panel>
    <Modal open={asking} title={`‘${asked?.title}’ 이슈로 이동할까요?`} onDismiss={() => setAsking(false)}>
      <p>{asked?.question}</p>
      <Actions>
        <Button type="button" onClick={() => setAsking(false)}>더 둘러보기</Button>
        <ButtonLink data-variant="solid" href={asked ? nodeHref(asked) : "/board"}>이동하기</ButtonLink>
      </Actions>
    </Modal>
  </>;
}
