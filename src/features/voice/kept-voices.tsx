"use client";
import { useEffect } from "react";
import { refreshResults } from "@/entities/issue";
import { useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { toast } from "@/shared/ui";
import { deviceTraits } from "./device";
import { forgetChoice, keptChoices, markFlushed, markSent, useKept } from "./kept-store";
import { unsentOf } from "./pending";
import { sendKeptOnce } from "./send-kept";

/** 아직 보내지 않은 내 의견. 전체 의견에 하나를 더해 그릴 때 쓴다. */
export function useUnsentVoice(issue: number) {
  const { me } = useMe();
  return unsentOf(me, useKept().choices, issue);
}

/**
 * 로그인과 가입을 마친 사람이 어느 화면으로 돌아오든 남겨 둔 의견을 모두 보낸다. 레이아웃에 하나만 둔다.
 * 결과를 다시 받은 뒤에 남겨 둔 것을 지워, 내 화면에서 더해 그리던 숫자가 실제 결과로 끊김 없이 바뀐다.
 */
export function KeptVoices() {
  const { me, patch, refresh } = useMe();
  const ready = Boolean(me?.residence && me.demographics);
  useEffect(() => {
    if (!me || !ready) return markFlushed(false);
    let counted = 0;
    void sendKeptOnce(keptChoices(), me,
      (issue, choice, baseRevision) => send("POST", "/api/voice", { issue, choice, baseRevision, device: deviceTraits() }),
      async (issue, choice, { revision, held }) => {
        // 보류된 의견은 결과를 바꾸지 않는다.
        if (!held) { await refreshResults(issue); counted++; }
        if (typeof revision === "number" && held === Boolean(me.held)) patch((now) => ({ ...now, voices: { ...now.voices, [issue]: choice }, revisions: { ...now.revisions, [issue]: revision } }));
        else await refresh();
        forgetChoice(issue);
        markSent(issue);
      }, forgetChoice).then((sent) => {
      if (sent === null) return;
      markFlushed(true);
      if (counted) toast(`내 목소리 ${counted}개를 통계에 반영했어요`);
    });
    // 가입을 마친 순간과 화면을 연 순간에만 보낸다. 실패한 것은 그 이슈에서 다시 밀거나 다음에 열 때 보낸다.
  }, [ready]);
  return null;
}
