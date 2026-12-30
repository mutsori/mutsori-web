"use client";
import { useEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import styled from "styled-components";
import { nodeHref, type Published } from "@/features/board-galaxy";
import { pageWindow, refreshMyBoard, SORTS, SrOnly, TimeAgo, useMyBoard, usePosts, type PostPage, type PostSummary, type Sort } from "@/entities/board";
import { useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { Segments, Sub, TextButton, toast } from "@/shared/ui";

const Tools = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-2) var(--space-4);
  padding-bottom:var(--space-3); border-bottom:1px solid var(--line);
  /* 한 칸일 때는 순서가 그래프 위의 줄에 있다(board-view). */
  @container board (max-width:859px) { padding:0; & > * { display:none } }
`;
const Tabs = styled(Segments)`
  margin-top:0; width:11rem;
  button { min-height:var(--tap) }
`;
const List = styled.ol`
  margin:0; padding:0; list-style:none;
  /* 목록을 받는 동안에도 자리를 잡아 아래가 밀리지 않는다. */
  min-height:12rem;
  &:focus { outline:none }
  li { position:relative; padding:var(--space-2) var(--space-3); border-bottom:1px solid var(--divider) }
  /* 그래프에서 고른 글. 면의 색과 왼쪽 띠로 함께 알린다. */
  li[data-active] { background:var(--wash) }
  li[data-active]::before { content:""; position:absolute; left:0; top:var(--space-4); bottom:var(--space-4); width:3px; border-radius:3px; background:var(--wash-edge) }
  h2 { font-size:var(--text-md); font-weight:700; line-height:1.4; overflow-wrap:anywhere }
  h2 a { display:block; padding:var(--space-2) 0 var(--space-1); text-decoration:none }
  @media (hover:hover) { h2 a:hover { text-decoration:underline; text-underline-offset:3px } }
  [data-row] { font-family:system-ui,sans-serif; display:flex; flex-wrap:wrap; align-items:center; gap:0 var(--space-3); color:var(--sub); font-size:var(--text-sm) }
  [data-row] button { display:inline-flex; align-items:center; min-height:28px; padding:0; border:0; background:none; color:inherit; font-size:inherit }
  [data-counts] { display:flex; gap:var(--space-3); margin-left:auto; min-height:28px; align-items:center; white-space:nowrap; font-variant-numeric:tabular-nums }
  /* 웹폰트와 상대 시각이 늦게 와도 오른쪽 숫자 줄이 밀리지 않게 한다. */
  @container board (min-width:860px) {
    [data-counts] time { min-width:4.9em }
  }
  &[data-stale] { opacity:.6 }
`;
/* 공지처럼 어느 쪽, 어느 태그에서도 위에 있는 찬반 이슈. */
const Pinned = styled.ul`
  margin:0; padding:0; list-style:none;
  li { position:relative; padding:var(--space-2) var(--space-3); border-bottom:1px solid var(--divider); background:var(--wash) }
  li[data-active]::before { content:""; position:absolute; left:0; top:var(--space-3); bottom:var(--space-3); width:3px; border-radius:3px; background:var(--wash-edge) }
  a { display:flex; align-items:baseline; gap:var(--space-2); padding:var(--space-2) 0 var(--space-1); font-size:var(--text-md); font-weight:700; line-height:1.4; text-decoration:none }
  @media (hover:hover) { a:hover span { text-decoration:underline; text-underline-offset:3px } }
  b { flex:none; padding:1px 7px; border:1px solid var(--ink); border-radius:var(--radius-pill); font-size:var(--text-sm); font-weight:700 }
  [data-words] { display:flex; flex-wrap:wrap; gap:0 var(--space-3); color:var(--sub); font-size:var(--text-sm); line-height:1.7 }
  [data-words] i { display:inline-block; width:9px; height:9px; margin-right:6px; border-radius:50%; background:var(--tone) }
`;
const Pages = styled.nav`
  font-family:system-ui,sans-serif;
  display:flex; justify-content:center; gap:2px; font-variant-numeric:tabular-nums;
  a, span { display:grid; place-items:center; min-width:var(--tap); min-height:var(--tap); padding:0 var(--space-1); border-radius:var(--radius-pill); text-decoration:none }
  span { color:var(--sub); opacity:.5 }
  @media (hover:hover) { a:hover { background:var(--wash) } }
  a[aria-current] { background:var(--selected); color:var(--on-selected); font-weight:700 }
`;
const Foot = styled.div`
  display:flex; flex-direction:column; align-items:center; gap:var(--space-2); margin-top:var(--space-4);
`;

/** 목록의 주소. 처음 값(최신, 모든 태그, 1쪽)은 적지 않는다. */
export function listHref(sort: Sort, tag: string, page: number) {
  const query = new URLSearchParams({ ...(sort !== "new" && { sort }), ...(tag && { tag }), ...(page > 1 && { page: String(page) }) }).toString();
  return query ? `/board?${query}` : "/board";
}
export const postHref = (post: Pick<PostSummary, "id" | "group">) => (post.group ? `/board?group=${post.id}` : `/board/${post.id}`);
/** 새 탭으로 열거나 주소를 복사하려는 누르기는 브라우저에 맡긴다. */
export const plain = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export function SortTabs({ sort, onSort }: { sort: Sort; onSort: (sort: Sort) => void }) {
  return (
    <Tabs role="group" aria-label="글 순서">
      {(Object.keys(SORTS) as Sort[]).map((key) => (
        <button key={key} type="button" aria-pressed={sort === key} title={key === "hot" ? "최근 7일의 공감과 댓글이 많은 순서예요" : undefined}
          onClick={() => onSort(key)}>{SORTS[key]}</button>
      ))}
    </Tabs>
  );
}

type Props = {
  published: Published;
  rendered: PostPage; sort: Sort; tag: string; page: number;
  /** 그래프에서 고른 글. 목록에 있으면 그 줄을 알린다. */
  active: string | null;
  /** 목록에서 가리키거나 자판으로 옮겨 간 글을 그래프에 알린다. */
  onPoint: (id: string) => void;
  onOpen: (href: string, source: HTMLElement) => void;
  go: (sort: Sort, tag: string, push: boolean, page?: number) => void;
};
/** 글 목록. 합친 글은 묶은 질문 한 줄로 나온다. 제목은 진짜 링크라 새 탭으로 열거나 주소를 복사할 수 있다. */
export function BoardList({ published, rendered, sort, tag, page, active, onPoint, onOpen, go }: Props) {
  const { me } = useMe();
  const mine = useMyBoard(Boolean(me));
  const { list, current, loading, failed, stale } = usePosts(sort, tag, page, rendered);
  const posts = list?.posts ?? [], pages = list?.pages ?? 1;
  const top = useRef<HTMLDivElement>(null), rows = useRef<HTMLOListElement>(null);
  // 끝을 넘긴 쪽을 물으면 서버가 마지막 쪽을 준다. 주소도 그 쪽으로 고친다.
  const given = current ? list!.page : page;
  useEffect(() => { if (given !== page) go(sort, tag, false, given); }, [given, page, sort, tag, go]);
  function turn(event: MouseEvent, to: number) {
    if (!plain(event)) return;
    event.preventDefault();
    go(sort, tag, true, to);
    // 쪽 번호는 목록의 끝에 있다. 새 쪽은 처음부터 읽게 한다.
    top.current?.scrollIntoView();
    rows.current?.focus({ preventScroll: true });
  }
  const hidden = new Set(mine?.hiddenPosts);
  const shown = posts.filter((post) => !hidden.has(post.id));

  async function showHidden() {
    const result = await send("DELETE", "/api/board/hides");
    if (result.error !== undefined) return toast(result.error);
    await refreshMyBoard();
  }
  // 글이 하나도 없으면 그래프가 찬반 이슈를 대신 띄운다. 그때만 고정한 줄과 그래프를 잇는다.
  const inGraph = !tag && current && list?.total === 0;
  return (
    <div ref={top} style={{ scrollMarginTop: 10 }}>
      <Tools>
        <SortTabs sort={sort} onSort={(key) => go(key, tag, false)} />
      </Tools>
      {published.nodes.length > 0 && (
        <Pinned aria-label="고정한 찬반 이슈">
          {published.nodes.map((issue) => (
            <li key={issue.id} data-active={(inGraph && active === issue.id) || undefined}
              onPointerEnter={(event) => { if (inGraph && event.pointerType === "mouse") onPoint(issue.id); }}>
              <a href={nodeHref(issue)} onFocus={() => { if (inGraph) onPoint(issue.id); }}><b>찬반 이슈</b><span>{issue.title}</span></a>
              <div data-words>
                <span>{inGraph && <i style={{ "--tone": `var(--tag-${published.colored.indexOf(issue.tags[0]) + 1})` } as CSSProperties} />}{issue.tags[0]}</span>
                {issue.tags.slice(1).map((word) => <span key={word}>#{word}</span>)}
              </div>
            </li>
          ))}
        </Pinned>
      )}
      <List ref={rows} tabIndex={-1} aria-label={pages > 1 ? `글 목록 ${page}쪽` : "글 목록"} data-stale={stale || undefined} aria-busy={loading || stale}>
        {shown.map((post) => (
          <li key={post.id} data-post={post.id} data-active={active === post.id || undefined}
            onPointerEnter={(event) => { if (event.pointerType === "mouse" && !event.buttons) onPoint(post.id); }}>
            <h2>
              <a href={postHref(post)} onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) onPoint(post.id); }}
                onClick={(event) => { if (plain(event)) { event.preventDefault(); onOpen(postHref(post), event.currentTarget); } }}>{post.title}</a>
            </h2>
            <div data-row>
              {post.tags.map((one) => <button key={one} type="button" aria-label={`${one} 태그의 글만 보기`} onClick={() => go(sort, one, true)}>#{one}</button>)}
              <span data-counts>
                {post.group && <span><SrOnly>합친 글, </SrOnly>원글 {post.group}개</span>}
                <span>공감 {post.likes.toLocaleString("ko-KR")}</span>
                <span>댓글 {post.comments.toLocaleString("ko-KR")}</span>
                <TimeAgo at={post.at} />
              </span>
            </div>
          </li>
        ))}
        {loading && <li><Sub>글을 불러오고 있어요.</Sub></li>}
        {failed && <li><p>글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p></li>}
        {!loading && !failed && shown.length === 0 && (
          <li><p>{tag ? `#${tag} 태그의 글이 아직 없어요.` : "아직 글이 없어요."} 다뤘으면 하는 이슈를 먼저 꺼내 보세요.</p></li>
        )}
      </List>
      <Foot>
        {pages > 1 && (
          <Pages aria-label="글 목록 쪽">
            {page > 1 ? <a href={listHref(sort, tag, page - 1)} onClick={(event) => turn(event, page - 1)}>이전</a> : <span>이전</span>}
            {pageWindow(Math.min(page, pages), pages).map((one) => (
              <a key={one} href={listHref(sort, tag, one)} aria-label={`${one}쪽`} aria-current={one === page ? "page" : undefined} onClick={(event) => turn(event, one)}>{one}</a>
            ))}
            {page < pages ? <a href={listHref(sort, tag, page + 1)} onClick={(event) => turn(event, page + 1)}>다음</a> : <span>다음</span>}
          </Pages>
        )}
        {hidden.size > 0 && <Sub>내가 숨긴 글 {hidden.size}개는 보이지 않아요. <TextButton type="button" onClick={showHidden} style={{ fontSize: "inherit" }}>모두 다시 보기</TextButton></Sub>}
      </Foot>
    </div>
  );
}
