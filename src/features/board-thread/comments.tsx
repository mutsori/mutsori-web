"use client";
import { useEffect, useState } from "react";
import styled from "styled-components";
import { aliasName, patchMyBoard, refreshMyBoard, refreshThread, StanceTag, TimeAgo, type Comment, type MyBoard } from "@/entities/board";
import type { useGate } from "@/entities/me";
import { send } from "@/shared/api";
import { Segments, Sub, TextButton, toast } from "@/shared/ui";
import { CommentForm, type CommentDraft } from "./comment-form";
import type { Target } from "./dialogs";
import { More } from "./more";

const Section = styled.section`
  margin-top:var(--space-8); padding-top:var(--space-5); border-top:1px solid var(--line);
  [data-head] { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-2) var(--space-4) }
  [data-sort] { margin-top:0; width:12rem }
  [data-sort] button { min-height:var(--tap) }
  ol { margin:0; padding:0; list-style:none }
  & > ol { margin-top:var(--space-4) }
  & > ol > li { padding:var(--space-3) 0; border-top:1px solid var(--divider) }
  ol ol { margin-left:var(--space-5); padding-left:var(--space-3); border-left:2px solid var(--divider) }
  ol ol > li { padding-top:var(--space-3) }
  [data-top] { display:flex; align-items:center; gap:var(--space-2); min-height:var(--tap) }
  [data-who] { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-2); flex:1; min-width:0; font-size:var(--text-sm) }
  [data-who] time, [data-who] [data-edited] { color:var(--sub) }
  [data-body] { white-space:pre-wrap; overflow-wrap:anywhere; line-height:1.65 }
  [data-gone] { display:flex; flex-wrap:wrap; align-items:center; gap:0 var(--space-2); min-height:var(--tap); color:var(--sub) }
  [data-reply] { justify-content:flex-start; font-size:var(--text-sm) }
  [data-write] { margin-top:var(--space-4) }
  [data-inline] { margin:var(--space-2) 0 }
`;
const DRAFT = "mutsori-board-comment";
type Gate = ReturnType<typeof useGate>;
type Mine = NonNullable<MyBoard["post"]>["comments"];
const NONE: Mine = { mine: [], reported: [], hidden: [] };

/**
 * 댓글과 한 단계 답글. 순서는 등록순이 기본이고 최신순으로 바꿀 수 있다. 답글은 늘 단 순서대로 보인다.
 * 이름은 이 글 안에서만 쓰는 "글쓴이"와 "익명 N"이다.
 */
export function Comments({ post, comments, mine = NONE, gate, ask }: {
  post: string; comments: Comment[]; mine?: Mine; gate: Gate; ask: (kind: "report" | "delete", target: Target) => void;
}) {
  const [latest, setLatest] = useState(false);
  const [replying, setReplying] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [kept, setKept] = useState<{ parent: string | null; body: string } | null>(null);

  // 로그인이나 가입을 하러 가기 전에 쓰던 댓글을 되살린다. 한 번 읽고 지운다.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
      sessionStorage.removeItem(DRAFT);
      if (saved?.post !== post || typeof saved.body !== "string") return;
      const parent = typeof saved.parent === "string" ? saved.parent : null;
      setKept({ parent, body: saved.body });
      setReplying(parent);
    } catch { /* 저장한 것이 없는 것과 같다 */ }
  }, [post]);

  const tops = comments.filter((comment) => comment.parent === null);
  const ordered = latest ? [...tops].reverse() : tops;
  const replies = (id: string) => comments.filter((comment) => comment.parent === id);
  const total = comments.filter((comment) => comment.state === "ok").length;

  const write = (parent: string | null) => async (draft: CommentDraft) => {
    const leaving = () => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ post, parent, body: draft.body })); } catch { /* 이 탭에만 남는다 */ } };
    if (gate.me === undefined) return "잠시 뒤 다시 눌러 주세요.";
    if (!gate.me || !gate.me.residence || !gate.me.demographics) { leaving(); gate.pass(); return ""; }
    const result = await send("POST", `/api/board/posts/${post}/comments`, { ...draft, parent });
    if (result.error !== undefined) {
      if (result.status === 401 || result.code) leaving();
      return gate.leave(result) ? "" : result.error;
    }
    setReplying(null); setKept(null);
    await Promise.all([refreshThread(post), refreshMyBoard(post)]);
    return "";
  };
  const edit = (id: string) => async (draft: CommentDraft) => {
    const result = await send("PUT", `/api/board/comments/${id}`, draft);
    if (result.error !== undefined) return gate.leave(result) ? "" : result.error;
    setEditing(null);
    await refreshThread(post);
    toast("댓글을 고쳤어요.");
    return "";
  };
  async function hide(id: string, on: boolean) {
    if (!gate.me) return void gate.pass();
    void patchMyBoard(post, (now) => now.post ? { ...now, post: { ...now.post, comments: { ...now.post.comments, hidden: on ? [...now.post.comments.hidden, id] : now.post.comments.hidden.filter((one) => one !== id) } } } : now);
    const result = await send("POST", "/api/board/hides", { kind: "comment", id, on });
    if (result.error !== undefined) { toast(result.error); void refreshMyBoard(post); }
  }

  function row(comment: Comment, top: boolean) {
    const own = mine.mine.includes(comment.id);
    const children = top ? replies(comment.id) : [];
    const name = comment.who === null ? "" : aliasName(comment.who);
    return (
      <li key={comment.id}>
        {comment.state !== "ok" ? (
          <p data-gone>{comment.state === "deleted" ? "지운 댓글이에요." : "관리자가 가린 댓글이에요."}</p>
        ) : mine.hidden.includes(comment.id) ? (
          <p data-gone>숨긴 댓글이에요. <TextButton type="button" onClick={() => hide(comment.id, false)}>다시 보기</TextButton></p>
        ) : editing === comment.id ? (
          <div data-inline>
            <CommentForm label={`${name}(나)의 댓글 고치기`} start={{ body: comment.body ?? "", stance: comment.stance }} action="고친 댓글 올리기" autoFocus
              submit={edit(comment.id)} onCancel={() => setEditing(null)} />
          </div>
        ) : (
          <>
            <div data-top>
              <p data-who>
                <strong>{name}</strong>
                {own && <span>(나)</span>}
                <StanceTag stance={comment.stance} />
                <TimeAgo at={comment.at} />
                {comment.edited && <span data-edited>고침</span>}
              </p>
              <More label={`${name}의 댓글 더 보기`} items={own
                ? [{ label: "고치기", run: () => { setReplying(null); setEditing(comment.id); } }, { label: "지우기", run: () => ask("delete", { kind: "comment", id: comment.id }) }]
                : [mine.reported.includes(comment.id) ? { label: "신고했어요" } : { label: "신고", run: () => { if (gate.pass()) ask("report", { kind: "comment", id: comment.id }); } },
                  { label: "이 댓글 숨기기", run: () => hide(comment.id, true) }]} />
            </div>
            <p data-body>{comment.body}</p>
          </>
        )}
        {top && (comment.state === "ok" || children.length > 0) && replying !== comment.id && editing !== comment.id && comment.state !== "hidden" && (
          <TextButton data-reply type="button" aria-expanded={false} onClick={() => { setEditing(null); setKept(null); setReplying(comment.id); }}>답글 달기</TextButton>
        )}
        {children.length > 0 && <ol aria-label={`${name || "지운 댓글"}에 달린 답글`}>{children.map((child) => row(child, false))}</ol>}
        {top && replying === comment.id && (
          <div data-inline>
            <CommentForm label={name ? `${name}에게 답글` : "답글"} autoFocus restore={kept?.parent === comment.id ? kept.body : undefined}
              submit={write(comment.id)} onCancel={() => { setReplying(null); setKept(null); }} />
          </div>
        )}
      </li>
    );
  }

  return (
    <Section aria-labelledby="comments-title">
      <div data-head>
        <h2 id="comments-title">댓글 {total.toLocaleString("ko-KR")}개</h2>
        <Segments data-sort role="group" aria-label="댓글 순서">
          <button type="button" aria-pressed={!latest} onClick={() => setLatest(false)}>등록순</button>
          <button type="button" aria-pressed={latest} onClick={() => setLatest(true)}>최신순</button>
        </Segments>
      </div>
      <div data-write>
        <CommentForm key={kept?.parent === null ? "kept" : "new"} label="댓글 쓰기" submit={write(null)}
          restore={kept?.parent === null ? kept.body : undefined} />
      </div>
      {comments.length === 0 ? <Sub style={{ marginTop: 16 }}>아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</Sub> : <ol>{ordered.map((comment) => row(comment, true))}</ol>}
    </Section>
  );
}
