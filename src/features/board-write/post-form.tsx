"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import { BODY, NO_STANCE, stanceError, StancePicker, TITLE, type Post, type RichDoc, type StanceChoice } from "@/entities/board";
import { useGate } from "@/entities/me";
import { send } from "@/shared/api";
import { Box, Button, ButtonLink, ErrorText, Input, Stack, Sub, TextButton, toast, WaitText } from "@/shared/ui";
import { clearDraft, loadDraft, saveDraft, type Draft } from "./draft";
import { Editor } from "./editor";
import { TagInput } from "./tag-input";

const Form = styled.form`
  margin-top:var(--space-4);
  [data-label] { display:block; font-size:var(--text-sm) }
  [data-count] { display:flex; justify-content:space-between; gap:var(--space-3); margin-top:var(--space-1) }
  [data-count] span:last-child { flex:none; font-variant-numeric:tabular-nums }
  [data-over] { color:var(--error) }
  [data-actions] { display:flex; flex-wrap:wrap; gap:var(--space-2); align-items:center }
  [data-actions] > :first-child { flex:1 1 12rem }
  /* 오류 문장이 나와도 단추가 밀리지 않게 한 줄의 자리를 남긴다. */
  [data-error] { min-height:1.6em }
`;
const Guide = styled(Box)`
  font-size:var(--text-sm); line-height:1.6;
  ul { margin:var(--space-1) 0 0; padding-left:var(--space-5) }
  a { text-decoration:underline }
`;
const count = (text: string) => [...text.replace(/\s+/g, " ").trim()].length;

/**
 * 글을 쓰거나 고친다. post가 있으면 고치는 화면이다.
 * 새 글은 쓰는 동안 이 브라우저에 저장해, 로그인하러 다녀와도 그대로 남는다.
 */
export function PostForm({ post }: { post?: Post }) {
  const router = useRouter();
  const gate = useGate();
  const ids = { title: useId(), body: useId(), bodyHelp: useId(), error: useId() };
  const [start, setStart] = useState<Draft | null>(post ? { title: post.title, body: post.body, tags: post.tags } : null);
  const [ready, setReady] = useState(Boolean(post));
  const [restored, setRestored] = useState(false);
  const [title, setTitle] = useState(post?.title ?? "");
  const [tags, setTags] = useState(post?.tags ?? []);
  const [stance, setStance] = useState<StanceChoice>(post?.stance ? { on: true, stance: post.stance } : NO_STANCE);
  const body = useRef<{ doc: RichDoc | null; length: number }>({ doc: post?.body ?? null, length: -1 });
  const [length, setLength] = useState<number | null>(null);
  /** error는 서버가 돌려준 문장이다. 내 입력의 문제는 지금 값으로 다시 본다. */
  const [state, setState] = useState({ busy: false, error: "", tried: false });
  const touched = () => { if (state.error) setState({ ...state, error: "" }); };
  const [round, setRound] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** 아직 저장하지 않은 마지막 글. */
  const unsaved = useRef<Draft | null>(null);
  const settle = () => { clearTimeout(timer.current); unsaved.current = null; };

  useEffect(() => {
    if (post) return;
    const draft = loadDraft();
    if (draft) { setStart(draft); setTitle(draft.title); setTags(draft.tags); body.current.doc = draft.body; setRestored(Boolean(draft.title || draft.body || draft.tags.length)); }
    setReady(true);
  }, [post]);
  // 저장을 기다리는 사이에 화면을 떠나면 바로 저장한다.
  useEffect(() => {
    const flush = () => { clearTimeout(timer.current); if (unsaved.current) saveDraft(unsaved.current); unsaved.current = null; };
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("pagehide", flush); flush(); };
  }, []);

  /** 글쇠마다 쓰지 않고 잠깐 멈췄을 때 저장한다. */
  function keep(next: Partial<Draft>) {
    if (post) return;
    clearTimeout(timer.current);
    const draft = { title, tags, body: body.current.doc, ...next };
    unsaved.current = draft;
    timer.current = setTimeout(() => { saveDraft(draft); unsaved.current = null; }, 400);
  }
  function startOver() {
    settle();
    clearDraft();
    setStart(null); setTitle(""); setTags([]); setStance(NO_STANCE); setLength(0); setRestored(false);
    body.current = { doc: null, length: 0 };
    setState({ busy: false, error: "", tried: false });
    setRound(round + 1);
  }

  const titleLength = count(title);
  const bodyLength = length ?? 0;
  const problems = {
    title: titleLength < TITLE.min || titleLength > TITLE.max ? `제목은 ${TITLE.min}~${TITLE.max}자로 써 주세요.` : "",
    body: bodyLength < BODY.min || bodyLength > BODY.max ? `본문은 ${BODY.min}~${BODY.max.toLocaleString("ko-KR")}자로 써 주세요.` : "",
    tags: tags.length < 1 ? "태그를 하나 이상 달아 주세요." : "",
    stance: stanceError(stance),
  };
  const first = problems.title || problems.body || problems.tags || problems.stance;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state.busy) return;
    if (first || !body.current.doc) return setState({ busy: false, error: "", tried: true });
    // 로그인이나 가입이 남았으면 다녀온다. 쓰던 글은 저장해 둔 것을 다시 보여 준다.
    if (!post) { settle(); saveDraft({ title, tags, body: body.current.doc }); }
    if (!gate.pass()) return;
    setState({ busy: true, error: "", tried: true });
    const input = { title, body: body.current.doc, tags, stance: stance.on ? stance.stance : null };
    const result = post ? await send("PUT", `/api/board/posts/${post.id}`, input) : await send<{ id: string }>("POST", "/api/board/posts", input);
    if (result.error !== undefined) {
      if (gate.leave(result)) return;
      return setState({ busy: false, error: result.error, tried: true });
    }
    if (!post) { settle(); clearDraft(); }
    toast(post ? "글을 고쳤어요." : "글을 올렸어요.");
    router.push(`/board/${post ? post.id : (result.data as { id: string }).id}`);
  }

  const shown = state.tried ? first || state.error : "";
  return (
    <Form onSubmit={submit} noValidate>
      <Stack>
        <Guide aria-label="글을 쓰기 전에">
          <p><strong>함께 다뤘으면 하는 이슈를 꺼내 주세요.</strong></p>
          <ul>
            <li>정당이나 정치인의 지지도를 묻는 글, 개인정보, 욕설은 올릴 수 없어요.</li>
            <li>이름은 보이지 않아요. 다만 글은 서버에서 내 계정과 이어져 저장돼요.</li>
            <li>비슷한 글을 찾고 은하에서 가까이 놓으려고, 글을 올리면 제목과 본문을 구글의 AI(Gemini)로 보내요. 구글이 제품 개선에 쓰거나 사람이 읽을 수 있어요. <a href="/privacy" target="_blank" rel="noopener">자세히 보기</a></li>
          </ul>
        </Guide>
        <div>
          <label data-label htmlFor={ids.title}>제목</label>
          <Input id={ids.title} value={title} maxLength={TITLE.max * 2} autoComplete="off" enterKeyHint="next"
            aria-invalid={state.tried && Boolean(problems.title)}
            onChange={(event) => { setTitle(event.target.value); keep({ title: event.target.value }); touched(); }}
            onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
          <Sub data-count><span>{TITLE.min}자 이상 써 주세요.</span><span data-over={titleLength > TITLE.max || undefined}>{titleLength}/{TITLE.max}</span></Sub>
        </div>
        <div>
          <span data-label id={ids.body}>본문</span>
          {ready
            ? <Editor key={round} initial={start?.body ?? null} labelledBy={ids.body} describedBy={ids.bodyHelp} invalid={state.tried && Boolean(problems.body)}
                onChange={(doc, size, first) => { body.current = { doc, length: size }; setLength(size); if (!first) { keep({ body: doc }); touched(); } }} />
            : <EditorSpace />}
          <Sub data-count id={ids.bodyHelp}>
            <span>굵게, 기울임, 목록, 인용, 링크를 쓸 수 있어요.</span>
            <span data-over={bodyLength > BODY.max || undefined}>{bodyLength.toLocaleString("ko-KR")}/{BODY.max.toLocaleString("ko-KR")}</span>
          </Sub>
        </div>
        <TagInput value={tags} invalid={state.tried && Boolean(problems.tags)} onChange={(next) => { setTags(next); keep({ tags: next }); touched(); }} />
        <StancePicker what="글" value={stance} onChange={(next) => { setStance(next); touched(); }} />
        <div>
          <ErrorText data-error id={ids.error} role="alert">{shown && <WaitText>{shown}</WaitText>}</ErrorText>
          <div data-actions>
            <Button type="submit" data-variant="solid" disabled={state.busy} aria-describedby={shown ? ids.error : undefined}>{post ? "고친 글 올리기" : "올리기"}</Button>
            <ButtonLink href={post ? `/board/${post.id}` : "/board"}>그만두기</ButtonLink>
          </div>
          {!post && (
            <Sub style={{ marginTop: 8 }}>
              쓰던 글은 이 브라우저에만 7일 동안 저장돼요.{" "}
              {restored && <TextButton type="button" onClick={startOver} style={{ fontSize: "inherit", minHeight: 0 }}>쓰던 글 지우고 새로 쓰기</TextButton>}
            </Sub>
          )}
        </div>
      </Stack>
    </Form>
  );
}

const Space = styled.div`
  margin-top:var(--space-1); border:1px solid var(--field); border-radius:var(--radius-control);
  /* 도구 줄(44px + 여백 8px + 선 1px)과 글 쓰는 칸의 높이 */
  height:calc(var(--tap) + 9px + 14rem);
`;
/** 에디터가 뜨기 전의 빈 자리. 높이가 같아 뜰 때 화면이 밀리지 않는다. */
function EditorSpace() { return <Space aria-hidden="true" />; }
