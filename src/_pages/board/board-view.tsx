"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import styled from "styled-components";
import { COLORED_TAGS, ISSUE_LIKES, isBoardId, isSort, normalizeTag, readPage, type PostPage, type Sort } from "@/entities/board";
import { Galaxy, galaxyFolded, nodeHref, useGalaxyFold, type Published } from "@/features/board-galaxy";
import type { Inline } from "@/features/board-thread";
import { ButtonLink, media, Sub } from "@/shared/ui";
import { BoardList, listHref, SortTabs } from "./board-list";
import { OpenedGroup, OpenedThread } from "./opened";

/* 두 칸으로 나눌지는 화면이 아니라 게시판 틀의 폭으로 정한다. 왼쪽 메뉴를 접으면 폭이 달라지기 때문이다. */
const Frame = styled.div`
  container:board / inline-size; max-width:var(--page-wide); margin:0 auto; padding:var(--space-5) var(--space-4) 48px;
  ${media.desktop} { padding:var(--space-8) var(--space-8) 48px }
`;
const Head = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-3);
`;
const Filters = styled.div`
  display:flex; align-items:center; justify-content:space-between; gap:var(--space-2); margin:var(--space-4) 0;
  /* 한 칸이면 태그가 한 줄을 다 쓰고, 순서와 그래프 스위치가 그 아래 줄의 양 끝에 놓인다. */
  [data-narrow-sort] { display:none }
  @container board (max-width:859px) {
    flex-wrap:wrap; row-gap:var(--space-3);
    [data-chips] { flex:0 0 calc(100% + 6px) }
    [data-narrow-sort] { display:block }
    /* 글을 읽는 동안에는 자리만 남겨 스위치가 움직이지 않게 한다. */
    [data-narrow-sort][data-reading] { visibility:hidden }
  }
  [data-chips] { display:flex; gap:var(--space-2); min-width:0; padding:3px; margin:-3px; overflow-x:auto; scrollbar-width:none }
  [data-chips] button {
    font-family:system-ui,sans-serif;
    flex:none; display:inline-flex; align-items:center; gap:6px; min-height:var(--tap); padding:0 var(--space-4);
    border:1px solid var(--ink); border-radius:var(--radius-pill); background:var(--surface); font-size:var(--text-md);
  }
  [data-chips] [aria-pressed=true] { background:var(--selected); color:var(--on-selected); font-weight:700 }
  /* 그래프에서 색을 받은 태그. 많이 쓰인 순서대로 네 개다. 그래프를 접으면 색도 감춘다. */
  [data-chips] i { width:10px; height:10px; border:1px solid var(--tone); border-radius:50%; background:var(--tone-soft) }
  ${galaxyFolded} [data-chips] i { display:none }
  /* 그래프를 켜고 끄는 스위치. 처음 그릴 때 어긋나지 않게 모양은 html에 적어 둔 값을 본다. */
  [data-fold] { flex:none; display:inline-flex; align-items:center; gap:var(--space-2); min-height:var(--tap); padding:0 0 0 var(--space-1); border:0; background:none; font-size:var(--text-md); white-space:nowrap }
  [data-fold] span { position:relative; width:42px; height:26px; border:1px solid var(--ink); border-radius:var(--radius-pill); background:var(--selected); transition:background .16s }
  [data-fold] span::after { content:""; position:absolute; top:3px; left:3px; width:18px; height:18px; border-radius:50%; background:var(--on-selected); transform:translateX(16px); transition:transform .16s, background .16s }
  ${galaxyFolded} [data-fold] span { background:var(--surface) }
  ${galaxyFolded} [data-fold] span::after { background:var(--ink); transform:none }
  @media (prefers-reduced-motion:reduce) { [data-fold] span, [data-fold] span::after { transition:none } }
`;
const Columns = styled.div`
  /* 글을 받는 동안 페이지가 짧으면 글 머리까지 내려가지 못한다. 그래프가 위에 놓일 때는 한 화면 높이를 잡아 둔다. */
  @container board (max-width:859px) { [data-reading] { min-height:100svh } }
  display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-4); align-items:start;
  & > [data-board] { min-width:0 }
  @container board (min-width:860px) {
    grid-template-columns:minmax(0,51fr) minmax(0,49fr); gap:var(--space-8);
    & > section:first-child { position:sticky; top:var(--space-4) }
  }
  ${galaxyFolded} { display:block; max-width:var(--page-narrow) }
`;

type Open = { kind: "post" | "group"; id: string } | null;
type Props = { published: Published; rendered: PostPage; tags: string[]; sort: Sort; tag: string; page: number; open: Open };

/** 주소에서 순서, 태그, 쪽, 연 글을 읽는다. 정적 화면이라 Suspense 안에서 읽는다. */
export function BoardViewFromUrl(props: Pick<Props, "rendered" | "tags" | "published">) {
  const params = useSearchParams();
  const post = usePathname().match(/^\/board\/([^/]+)$/)?.[1];
  const sort = params.get("sort"), group = params.get("group");
  const open: Open = isBoardId(post) ? { kind: "post", id: post } : isBoardId(group) ? { kind: "group", id: group } : null;
  return <BoardView {...props} sort={isSort(sort) ? sort : "new"} tag={normalizeTag(params.get("tag") ?? "") ?? ""} page={readPage(params.get("page"))} open={open} />;
}

/** 순서, 태그, 쪽을 바꾸면 주소만 고친다. 순서나 태그를 바꾸면 1쪽부터 본다. 화면 전체를 다시 받지 않고 목록과 그래프만 바뀐다. */
function go(sort: Sort, tag: string, push: boolean, page = 1) {
  window.history[push ? "pushState" : "replaceState"](null, "", listHref(sort, tag, page));
}

/**
 * 이슈 게시판. 그래프와 목록을 나란히(좁으면 그래프를 위에) 두고, 글을 누르면 목록 자리에서 글과 댓글이 열린다.
 * 연 글은 주소(/board/번호, 묶음은 ?group=번호)에 적어 뒤로 가기와 새 탭, 주소 복사가 그대로 된다. 화면은 다시 받지 않는다.
 */
export function BoardView({ published, rendered, tags, sort, tag, page, open }: Props) {
  const [folded, fold] = useGalaxyFold();
  const [active, setActive] = useState<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  /** 글을 열기 전에 읽던 자리와 누른 곳. 돌아오면 되살린다. */
  const kept = useRef<{ scroll: number; focus: HTMLElement | null; list: string } | null>(null);
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chips = tag && !tags.includes(tag) ? [tag, ...tags] : tags;
  const key = open ? `${open.kind}:${open.id}` : "";

  const openItem = useCallback((href: string, source: HTMLElement | null) => {
    clearTimeout(hover.current);
    // 같은 글을 연달아 두 번 열어 뒤로 가기가 한 번 헛돌지 않게 한다.
    if (window.location.pathname + window.location.search === href) return;
    if (!kept.current) kept.current = { scroll: window.scrollY, focus: source, list: window.location.pathname + window.location.search };
    window.history.pushState(null, "", href);
  }, []);
  const back = useCallback(() => {
    // 목록에서 열었으면 뒤로 가기와 같다. 주소로 바로 들어왔으면 목록으로 바꾼다.
    if (kept.current) window.history.back();
    else go("new", "", true);
  }, []);
  const inline: Inline = { back, tag: (one) => { kept.current = null; go("new", one, true); window.scrollTo(0, 0); } };

  // 글이 열리면 글의 머리가 보이게 하고 돌아가기에 초점을 둔다. 닫히면 읽던 자리와 초점을 되살린다.
  const previous = useRef(key);
  useLayoutEffect(() => {
    if (previous.current === key) return;
    const was = previous.current;
    previous.current = key;
    if (key) {
      const top = board.current!.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight - 320) window.scrollTo(0, window.scrollY + top - 10);
      board.current!.querySelector<HTMLElement>("[data-back]")?.focus({ preventScroll: true });
    } else if (was && kept.current) {
      const { scroll, focus } = kept.current;
      kept.current = null;
      window.scrollTo(0, scroll);
      (focus?.isConnected ? focus : board.current!.querySelector<HTMLElement>(`[data-post="${was.split(":")[1]}"] a`))?.focus({ preventScroll: true });
    }
  }, [key]);
  // 앞으로 가기로 다시 열었을 때처럼 기억한 자리가 없는데 목록으로 돌아오면 그대로 둔다.
  useEffect(() => { if (!key) kept.current = null; }, [key]);
  useEffect(() => {
    if (!key) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      back();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [key, back]);

  /** 목록 위를 지나가기만 할 때는 바꾸지 않고, 잠깐 머물면 그래프에서 그 글을 고른다. */
  const point = (id: string) => { clearTimeout(hover.current); hover.current = setTimeout(() => setActive(id), 145); };
  useEffect(() => () => clearTimeout(hover.current), []);

  return (
    <Frame>
      <Head><h1>이슈 게시판</h1><ButtonLink data-variant="solid" href="/board/new">이슈 꺼내기</ButtonLink></Head>
      <Sub style={{ marginTop: 8 }}>다뤘으면 하는 이슈를 꺼내 주세요. {ISSUE_LIKES}명이 공감하면 찬반 이슈로 올릴지 검토해요. 이름은 보이지 않아요.</Sub>
      <Filters>
        <div data-chips role="group" aria-label="태그로 보기">
          {chips.length > 0 && <button type="button" aria-pressed={!tag} onClick={() => go(sort, "", true)}>전체</button>}
          {chips.map((one) => {
            const tone = tags.indexOf(one) + 1;
            return (
              <button key={one} type="button" aria-pressed={tag === one} onClick={() => go(sort, tag === one ? "" : one, true)}>
                {tone > 0 && tone <= COLORED_TAGS && <i aria-hidden="true" style={{ "--tone": `var(--tag-${tone})`, "--tone-soft": `var(--tag-${tone}-soft)` } as CSSProperties} />}#{one}
              </button>
            );
          })}
        </div>
        <div data-narrow-sort data-reading={open ? "" : undefined}><SortTabs sort={sort} onSort={(key) => go(key, tag, false)} /></div>
        <button type="button" role="switch" aria-checked={!folded} data-fold onClick={() => fold(!folded)}>
          그래프<span aria-hidden="true" />
        </button>
      </Filters>
      <Columns>
        <Galaxy published={published} initiallyEmpty={rendered.posts.length === 0} tag={tag} active={open?.id ?? active} reading={Boolean(open)} onActive={setActive}
          onOpen={(node, source) => { setActive(node.id); if (open?.id !== node.id) openItem(nodeHref(node), source); }} />
        <div data-board data-reading={open ? "" : undefined} ref={board}>
          {open?.kind === "post" && <OpenedThread key={open.id} id={open.id} inline={inline} />}
          {open?.kind === "group" && <OpenedGroup key={open.id} id={open.id} inline={inline} />}
          {!open && <BoardList published={published} rendered={rendered} sort={sort} tag={tag} page={page} active={active} onPoint={point} onOpen={openItem} go={go} />}
        </div>
      </Columns>
    </Frame>
  );
}
