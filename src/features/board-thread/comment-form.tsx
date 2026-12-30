"use client";
import { useId, useState } from "react";
import styled from "styled-components";
import { COMMENT, NO_STANCE, stanceError, StancePicker, type Stance, type StanceChoice } from "@/entities/board";
import { Button, ErrorText, Sub, TextArea, WaitText } from "@/shared/ui";

const Form = styled.form`
  textarea { min-height:5.5rem; resize:vertical; line-height:1.6 }
  [data-count] { display:flex; justify-content:space-between; gap:var(--space-3); margin-top:var(--space-1) }
  [data-count] span:last-child { flex:none; font-variant-numeric:tabular-nums }
  [data-over] { color:var(--error) }
  [data-actions] { display:flex; gap:var(--space-2); margin-top:var(--space-2) }
  [data-actions] button { min-height:var(--tap) }
`;
export type CommentDraft = { body: string; stance: Stance | null };

/**
 * 댓글, 답글, 댓글 고치기에 함께 쓴다. submit은 오류 문장을 돌려주고, 잘 끝나면 빈 문자열을 돌려준다.
 * 새 댓글은 올린 뒤 칸을 비우고, onCancel이 있으면 "그만두기"를 보여 준다. start는 고칠 댓글, restore는 로그인하러 가기 전에 쓰던 글이다.
 */
export function CommentForm({ label, start, restore, submit, onCancel, action = "올리기", autoFocus }: {
  label: string; start?: CommentDraft; restore?: string; submit: (draft: CommentDraft) => Promise<string>; onCancel?: () => void; action?: string; autoFocus?: boolean;
}) {
  const id = useId();
  const [body, setBody] = useState(start?.body ?? restore ?? "");
  const [stance, setStance] = useState<StanceChoice>(start?.stance ? { on: true, stance: start.stance } : NO_STANCE);
  const [state, setState] = useState({ busy: false, error: "" });
  const length = [...body.trim()].length;
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (state.busy) return;
    const problem = length < COMMENT.min ? "댓글을 써 주세요." : length > COMMENT.max ? `댓글은 ${COMMENT.max.toLocaleString("ko-KR")}자까지 쓸 수 있어요.` : stanceError(stance);
    if (problem) return setState({ busy: false, error: problem });
    setState({ busy: true, error: "" });
    const error = await submit({ body, stance: stance.on ? stance.stance : null });
    setState({ busy: false, error });
    if (!error && !start) { setBody(""); setStance(NO_STANCE); }
  }
  return (
    <Form onSubmit={send} noValidate>
      <label htmlFor={id}><Sub as="span">{label}</Sub></label>
      <TextArea id={id} value={body} autoFocus={autoFocus}
        // 고칠 때는 글 끝에서 이어 쓰게 한다.
        onFocus={start ? (event) => { const end = event.currentTarget.value.length; if (event.currentTarget.selectionEnd === 0) event.currentTarget.setSelectionRange(end, end); } : undefined} maxLength={COMMENT.max * 2} aria-invalid={Boolean(state.error)}
        aria-describedby={state.error ? `${id}-error` : undefined}
        onChange={(event) => { setBody(event.target.value); if (state.error) setState({ busy: false, error: "" }); }} />
      <Sub data-count as="div"><span>이름 없이 올라가요.</span><span data-over={length > COMMENT.max || undefined}>{length.toLocaleString("ko-KR")}/{COMMENT.max.toLocaleString("ko-KR")}</span></Sub>
      <StancePicker what="댓글" value={stance} onChange={setStance} />
      {state.error && <ErrorText id={`${id}-error`} role="alert"><WaitText>{state.error}</WaitText></ErrorText>}
      <div data-actions>
        <Button type="submit" data-variant="solid" disabled={state.busy}>{action}</Button>
        {onCancel && <Button type="button" onClick={onCancel}>그만두기</Button>}
      </div>
    </Form>
  );
}
