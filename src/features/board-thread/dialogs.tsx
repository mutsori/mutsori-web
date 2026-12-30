"use client";
import { useState } from "react";
import styled from "styled-components";
import { REPORT_KEYS, REPORT_REASONS, type ReportReason } from "@/entities/board";
import { send } from "@/shared/api";
import { Button, ErrorText, Modal, Sub, WaitText } from "@/shared/ui";

const Actions = styled.div`
  display:grid; grid-template-columns:1fr 1fr; gap:var(--space-2); margin-top:var(--space-4);
`;
const Reasons = styled.fieldset`
  margin:var(--space-3) 0 0; padding:0; border:0;
  label { display:flex; align-items:center; gap:var(--space-3); min-height:var(--tap); font-size:var(--text-base) }
  input { width:22px; height:22px; flex:none; margin:0; accent-color:var(--ink) }
`;
export type Target = { kind: "post" | "comment"; id: string };
const NAME = { post: "글", comment: "댓글" };

/** 신고하는 까닭을 하나 고른다. 끝나면 done을 부른다. gate는 로그인이나 가입이 필요하다는 답을 받았을 때 보낸다. */
export function ReportModal({ target, onDismiss, done, leave }: {
  target: Target | null; onDismiss: () => void; done: (target: Target) => void; leave: (result: { status: number; code?: string }) => boolean;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [state, setState] = useState({ busy: false, error: "" });
  const [shown, setShown] = useState(target);
  // 닫히는 동안에도 내용이 남아 있게 마지막 대상을 기억하고, 새로 열 때 고른 것을 비운다.
  if (target && target !== shown) { setShown(target); setReason(null); setState({ busy: false, error: "" }); }
  async function submit() {
    if (!target) return;
    if (!reason) return setState({ busy: false, error: "신고하는 까닭을 골라 주세요." });
    setState({ busy: true, error: "" });
    const result = await send("POST", "/api/board/reports", { ...target, reason });
    if (result.error === undefined) { setState({ busy: false, error: "" }); return done(target); }
    if (leave(result)) return;
    setState({ busy: false, error: result.error });
  }
  return (
    <Modal open={Boolean(target)} title={`이 ${NAME[shown?.kind ?? "post"]}을 신고할까요?`} onDismiss={onDismiss}>
      <Reasons>
        <legend><Sub as="span">까닭을 하나 골라 주세요. 내 정보나 권리를 침해한 글도 여기로 알려 주세요. 누가 신고했는지는 보이지 않아요.</Sub></legend>
        {REPORT_KEYS.map((key) => (
          <label key={key}><input type="radio" name="report-reason" checked={reason === key} onChange={() => setReason(key)} />{REPORT_REASONS[key]}</label>
        ))}
      </Reasons>
      {state.error && <ErrorText role="alert"><WaitText>{state.error}</WaitText></ErrorText>}
      <Actions>
        <Button type="button" onClick={onDismiss}>그만두기</Button>
        <Button type="button" data-variant="solid" disabled={state.busy} onClick={submit}>신고하기</Button>
      </Actions>
    </Modal>
  );
}

/** 지우기 전에 한 번 더 묻는다. run이 오류 문장을 돌려주면 보여 주고, 비어 있으면 닫는다. */
export function DeleteModal({ target, onDismiss, run }: { target: Target | null; onDismiss: () => void; run: (target: Target) => Promise<string> }) {
  const [state, setState] = useState({ busy: false, error: "" });
  const [shown, setShown] = useState(target);
  if (target && target !== shown) { setShown(target); setState({ busy: false, error: "" }); }
  const post = (shown?.kind ?? "post") === "post";
  return (
    <Modal open={Boolean(target)} title={post ? "이 글을 지울까요?" : "이 댓글을 지울까요?"} onDismiss={onDismiss}>
      <p>{post ? "댓글과 공감도 함께 지워져요. 되돌릴 수 없어요." : "지우면 되돌릴 수 없어요."}</p>
      {state.error && <ErrorText role="alert"><WaitText>{state.error}</WaitText></ErrorText>}
      <Actions>
        <Button type="button" onClick={onDismiss}>그만두기</Button>
        <Button type="button" data-variant="solid" disabled={state.busy} onClick={async () => {
          if (!target) return;
          setState({ busy: true, error: "" });
          setState({ busy: false, error: await run(target) });
        }}>지우기</Button>
      </Actions>
    </Modal>
  );
}
