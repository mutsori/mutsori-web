"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import styled from "styled-components";
import {
  IssuePath, patchMyBoard, patchThread, refreshGraph, refreshGroup, refreshMyBoard, refreshThread, RichView, StanceTag, TimeAgo, useMyBoard, useThread, type Thread,
} from "@/entities/board";
import { useGate } from "@/entities/me";
import { send } from "@/shared/api";
import { Button, ButtonLink, Disclosure, TextButton, TextLink, toast } from "@/shared/ui";
import { Comments } from "./comments";
import { DeleteModal, ReportModal, type Target } from "./dialogs";
import { More } from "./more";

const Article = styled.article`
  [data-tags] { display:flex; flex-wrap:wrap; gap:0 var(--space-3); margin:0; padding:0; list-style:none }
  [data-tags] a { display:inline-flex; align-items:center; min-height:var(--tap); color:var(--sub); font-size:var(--text-sm) }
  h1, h2[data-title] { overflow-wrap:anywhere; text-wrap:balance }
  h2[data-title] { font-size:var(--text-xl); line-height:1.45 }
  [data-joined] { margin-top:var(--space-1); color:var(--sub); font-size:var(--text-sm) }
  [data-joined] a { text-underline-offset:3px }
  &[data-embedded] { padding:var(--space-4) 0; border-top:1px solid var(--divider) }
  &[data-embedded] [data-like] { margin-top:var(--space-4) }
  [data-meta] { display:flex; align-items:center; gap:var(--space-2); min-height:var(--tap); margin-top:var(--space-1) }
  [data-meta] p { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-2); flex:1; min-width:0; font-size:var(--text-sm) }
  [data-meta] time, [data-meta] [data-edited] { color:var(--sub) }
  [data-body] { margin-top:var(--space-4) }
  [data-like] { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-3); margin-top:var(--space-6) }
  [data-like] button { gap:var(--space-2); min-width:7.5rem; font-variant-numeric:tabular-nums }
  [data-like] svg { flex:none }
  [data-like] [aria-pressed=true] svg { fill:currentColor }
`;
const Notice = styled.div`
  display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-3); padding:var(--space-8) 0;
`;
const Back = styled.p`
  margin-bottom:var(--space-2);
`;

/** 게시판 목록 자리에서 열었을 때 쓰는 동작. 주소로 바로 들어온 글 화면에는 없다. */
export type Inline = { back: () => void; tag: (tag: string) => void };
const plain = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * 글 하나와 댓글. rendered는 서버 화면이나 목록이 준 값이고, 화면을 열 때 한 번 다시 확인한다.
 * inline은 목록 자리에서 열었을 때다. 돌아가기와 태그가 화면을 옮기지 않고 목록을 바꾼다.
 * embedded는 합친 묶음 안의 원글이다. 돌아가기 없이 이어 놓고 댓글은 접어 둔다. 공감은 여기 원글에서 누른다.
 */
export function ThreadView({ id, rendered, inline, embedded }: { id: string; rendered: Thread; inline?: Inline; embedded?: boolean }) {
  const router = useRouter();
  const gate = useGate();
  const { thread, gone } = useThread(id, rendered);
  const mine = useMyBoard(Boolean(gate.me), id);
  const [asking, setAsking] = useState<{ kind: "report" | "delete"; target: Target } | null>(null);
  const [busy, setBusy] = useState(false);
  const back = embedded ? null : inline
    ? <Back><TextButton type="button" data-back onClick={inline.back}>← 목록으로</TextButton></Back>
    : <Back><TextLink href="/board">← 이슈 게시판</TextLink></Back>;
  const others = inline ? <Button type="button" onClick={inline.back}>다른 글 보기</Button> : <ButtonLink href="/board">다른 글 보기</ButtonLink>;
  const Title = inline || embedded ? "h2" : "h1";

  if (embedded && (gone || thread.hidden)) return null;
  if (gone) return <>{back}<Notice><Title data-title>지워진 글이에요</Title>{others}</Notice></>;
  if (thread.hidden) return <>{back}<Notice><Title data-title>관리자가 가린 글이에요</Title>{others}</Notice></>;

  const { post, comments, joined, issue } = thread;
  const state = mine?.post;
  const liked = state?.liked ?? false;
  const hiddenByMe = mine?.hiddenPosts.includes(id) ?? false;

  async function like() {
    if (busy || !gate.pass()) return;
    if (mine === undefined) return;
    const on = !liked;
    setBusy(true);
    // 서버의 답을 기다리지 않고 먼저 그린다. 실패하면 되돌린다.
    void patchMyBoard(id, (now) => (now.post ? { ...now, post: { ...now.post, liked: on } } : now));
    void patchThread(id, (now) => (now.hidden ? now : { ...now, post: { ...now.post, likes: Math.max(0, now.post.likes + (on ? 1 : -1)) } }));
    const result = await send<{ liked: boolean; likes: number }>("PUT", `/api/board/posts/${id}/like`, { on });
    setBusy(false);
    if (result.error !== undefined) {
      void patchMyBoard(id, (now) => (now.post ? { ...now, post: { ...now.post, liked: !on } } : now));
      void patchThread(id, (now) => (now.hidden ? now : { ...now, post: { ...now.post, likes: Math.max(0, now.post.likes + (on ? -1 : 1)) } }));
      if (!gate.leave(result)) toast(result.error);
      return;
    }
    const { likes } = result.data;
    void patchThread(id, (now) => (now.hidden ? now : { ...now, read: Date.now(), post: { ...now.post, likes } }));
    // 그래프의 원 크기와 묶음의 공감 수는 서버가 다시 센 값으로 맞춘다.
    void refreshGraph();
    if (joined) void refreshGroup(joined.id);
  }
  async function hidePost(on: boolean) {
    if (!gate.me) return void gate.pass();
    const change = (now: NonNullable<typeof mine>) => ({ ...now, hiddenPosts: on ? [...now.hiddenPosts, id] : now.hiddenPosts.filter((one) => one !== id) });
    void patchMyBoard(id, change);
    void patchMyBoard(undefined, change);
    const result = await send("POST", "/api/board/hides", { kind: "post", id, on });
    if (result.error !== undefined) { toast(result.error); void refreshMyBoard(id); void refreshMyBoard(); }
    else if (on) toast("이 글을 숨겼어요. 목록에서도 보이지 않아요.");
  }
  async function remove(target: Target) {
    const result = await send("DELETE", target.kind === "post" ? `/api/board/posts/${id}` : `/api/board/comments/${target.id}`);
    if (result.error !== undefined) return gate.leave(result) ? "" : result.error;
    setAsking(null);
    if (target.kind === "post") {
      toast("글을 지웠어요.");
      void refreshGraph();
      if (joined) void refreshGroup(joined.id);
      if (inline) inline.back(); else if (!embedded) router.replace("/board");
      return "";
    }
    await refreshThread(id);
    toast("댓글을 지웠어요.");
    return "";
  }
  function reported(target: Target) {
    setAsking(null);
    toast("신고했어요. 확인할게요.");
    void patchMyBoard(id, (now) => !now.post ? now : target.kind === "post"
      ? { ...now, post: { ...now.post, reported: true } }
      : { ...now, post: { ...now.post, comments: { ...now.post.comments, reported: [...now.post.comments.reported, target.id] } } });
    void refreshThread(id);
  }

  return (
    <>
      {back}
      <Article data-embedded={embedded || undefined}>
        <ul data-tags aria-label="태그">
          {post.tags.map((tag) => (
            <li key={tag}>
              <Link href={`/board?tag=${encodeURIComponent(tag)}`} prefetch={false}
                onClick={(event) => { if (inline && plain(event)) { event.preventDefault(); inline.tag(tag); } }}>#{tag}</Link>
            </li>
          ))}
        </ul>
        <Title data-title>{post.title}</Title>
        {joined && !embedded && <p data-joined>비슷한 글과 함께 묶였어요. <Link href={`/board?group=${joined.id}`} prefetch={false}>{joined.question}</Link></p>}
        <div data-meta>
          <p>
            <strong>글쓴이</strong>
            {state?.mine && <span>(나)</span>}
            <StanceTag stance={post.stance} />
            <TimeAgo at={post.at} />
            {post.edited && <span data-edited>고침</span>}
          </p>
          <More label="이 글 더 보기" items={state?.mine
            ? [{ label: "고치기", run: () => router.push(`/board/${id}/edit`) }, { label: "지우기", run: () => setAsking({ kind: "delete", target: { kind: "post", id } }) }]
            : [state?.reported ? { label: "신고했어요" } : { label: "신고", run: () => { if (gate.pass()) setAsking({ kind: "report", target: { kind: "post", id } }); } },
              hiddenByMe ? { label: "숨기기 풀기", run: () => hidePost(false) } : { label: "이 글 숨기기", run: () => hidePost(true) }]} />
        </div>
        {hiddenByMe ? (
          <Notice><p>내가 숨긴 글이에요.</p><Button type="button" onClick={() => hidePost(false)}>다시 보기</Button></Notice>
        ) : (
          <>
            <div data-body><RichView doc={post.body} /></div>
            <div data-like>
              <Button type="button" aria-pressed={liked} onClick={like}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20.5 4.3 13a5 5 0 0 1 7-7.1l.7.7.7-.7a5 5 0 0 1 7 7.1z" /></svg>
                공감 {post.likes.toLocaleString("ko-KR")}
              </Button>
              {/* 묶인 글은 원글이 아니라 묶음의 공감으로 세므로 남은 수를 묶음에서만 보인다. */}
              {!embedded && (issue || !joined) && <IssuePath likes={post.likes} issue={issue} />}
            </div>
            {embedded ? (
              <Disclosure>
                <summary><span>댓글 {post.comments.toLocaleString("ko-KR")}개</span></summary>
                <Comments post={id} comments={comments} mine={state?.comments} gate={gate} ask={(kind, target) => setAsking({ kind, target })} />
              </Disclosure>
            ) : (
              <Comments post={id} comments={comments} mine={state?.comments} gate={gate} ask={(kind, target) => setAsking({ kind, target })} />
            )}
          </>
        )}
      </Article>
      <ReportModal target={asking?.kind === "report" ? asking.target : null} onDismiss={() => setAsking(null)} done={reported} leave={gate.leave} />
      <DeleteModal target={asking?.kind === "delete" ? asking.target : null} onDismiss={() => setAsking(null)} run={remove} />
    </>
  );
}
