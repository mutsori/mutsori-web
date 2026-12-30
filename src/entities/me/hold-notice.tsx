"use client";
import { useState } from "react";
import styled from "styled-components";
import { send } from "@/shared/api";
import { ErrorText, Sub, TextButton, WaitText } from "@/shared/ui";
import { useMe } from "./me";

const Notice = styled.div`
  margin-top:var(--space-2); padding:var(--space-2) var(--space-3); border:1px solid var(--line); border-radius:var(--radius-control);
  font-size:var(--text-sm);
`;

/** 경고를 받았거나 의견이 결과에서 빠져 있을 때 본인에게만 보인다. 의견은 그대로 저장돼 있고 바꿀 수 있다. */
export function HoldNotice() {
  const { me, refresh } = useMe();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!me?.held && !me?.warned) return null;
  async function ask() {
    setBusy(true);
    setError("");
    const result = await send("POST", "/api/hold-appeal");
    setError(result.error ?? "");
    if (result.error === undefined) await refresh();
    setBusy(false);
  }
  return (
    <Notice role="status">
      <p>{me.warned ? "여러 계정으로 참여한 것으로 보여요. 계속되면 내 의견을 결과에서 뺄 수 있어요."
        : `${me.held === "auto" ? "이 브라우저에서 여러 계정이 목소리를 내서" : "여러 계정이 함께 참여한 것으로 보여서"}, 확인이 끝날 때까지 내 의견은 결과에 넣지 않아요.`}</p>
      {me.appealed ? <Sub>확인을 요청했어요.</Sub> : <TextButton type="button" disabled={busy} onClick={ask}>함께 쓰는 기기예요. 확인 요청하기</TextButton>}
      {error && <ErrorText role="alert"><WaitText>{error}</WaitText></ErrorText>}
    </Notice>
  );
}
