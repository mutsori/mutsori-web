"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styled from "styled-components";
import type { Choice } from "@/entities/issue";
import { HoldNotice, useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { Button, ErrorText, Sub, TextButton, TextLink } from "@/shared/ui";
import { forgetChoice, keepChoice, recallChoice } from "./pending";

const Speak = styled.section`
  border-bottom:1px solid var(--line); padding-bottom:18px; margin-top:-6px; container-type:inline-size;
  [aria-live] { margin-top:var(--space-2) }
  [data-offer] { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-4); margin-top:var(--space-2) }
`;
const Choices = styled.div`
  max-width:34rem; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:var(--space-2); margin-top:var(--space-2);
  button {
    --c:var(--unsure); overflow-wrap:anywhere; min-height:50px; padding:var(--space-2) var(--space-1);
    border:2px solid var(--c); border-radius:var(--radius-control); background:var(--surface); font-weight:500; line-height:1.25;
  }
  [data-choice="1"] { --c:var(--yes) }
  [data-choice="2"] { --c:var(--no) }
  [aria-pressed=true] { font-weight:700; background:var(--c); color:var(--surface) }
  [data-choice="2"][aria-pressed=true] { color:var(--on-no) }
  /* 글자를 키워 세 개가 한 줄에 들어가지 않으면 세로로 놓는다. */
  @container (max-width:19rem) { grid-template-columns:1fr }
`;

const CHOICES = ["찬성", "반대", "잘 모르겠음"];

/**
 * 같은 기계를 가려내는 약한 신호. 브라우저가 갱신돼도 바뀌지 않는 값만 쓰고, 서버에서 일방향으로 바꿔 저장한다.
 * 화면을 돌리면 가로와 세로가 바뀌는 기기가 있어 짧은 쪽을 앞에 둔다.
 */
const deviceTraits = () =>
  [navigator.platform, Math.min(screen.width, screen.height), Math.max(screen.width, screen.height), screen.colorDepth, devicePixelRatio,
    navigator.hardwareConcurrency, navigator.maxTouchPoints, Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language].join("|").slice(0, 500);

export function Voice({ issue }: { issue: number }) {
  const { me, refresh } = useMe();
  const router = useRouter();
  const path = usePathname();
  const [pending, setPending] = useState<Choice | null>(null);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState(false);
  const [offer, setOffer] = useState<Choice | null>(null);
  const mine = pending ?? me?.voices[issue];
  const ready = Boolean(me?.residence);
  const saved = me?.voices[issue];

  // 로그인이나 동네 고르기를 마치고 돌아오면 아까 누른 선택을 한 번 물어본다.
  useEffect(() => {
    if (!ready) return;
    const kept = recallChoice(issue);
    if (kept && kept === saved) forgetChoice();
    setOffer(kept && kept !== saved ? kept : null);
  }, [ready, saved, issue]);

  async function speak(choice: Choice) {
    const next = encodeURIComponent(path);
    if (me === null || (me && !me.residence)) {
      keepChoice(issue, choice);
      return router.push(`/${me ? "welcome" : "login"}?next=${next}`);
    }
    forgetChoice();
    setOffer(null);
    setPending(choice);
    setError("");
    const result = await send("POST", "/api/voice", { issue, choice, baseRevision: me?.revisions[issue] ?? 0, device: deviceTraits() });
    if (result.error !== undefined) {
      if (result.status === 401) return router.push(`/login?next=${next}`);
      if (result.status === 409 && result.code === "revision") await refresh();
      if (result.code === "residence") return router.push(`/welcome?next=${next}`);
      setError(result.error);
    } else {
      if (me && !me.demographics && !Object.keys(me.voices).length) setInvite(true);
      await refresh();
    }
    setPending(null);
  }

  return (
    <Speak id="speak" tabIndex={-1}>
      <h2>목소리 내기</h2>
      <Choices>
        {CHOICES.map((label, k) => (
          <button key={label} type="button" data-choice={k + 1} aria-pressed={mine === k + 1} disabled={me === undefined || pending !== null} onClick={() => speak((k + 1) as Choice)}>
            {label}
          </button>
        ))}
      </Choices>
      {offer && !pending && <div data-offer aria-live="polite">
        <p>아까 고른 ‘{CHOICES[offer - 1]}’{offer === 2 ? "로" : "으로"} 목소리를 낼까요?</p>
        <Button type="button" data-variant="solid" onClick={() => speak(offer)}>목소리 내기</Button>
        <TextButton type="button" onClick={() => { forgetChoice(); setOffer(null); }}>취소</TextButton>
      </div>}
      <Sub aria-live="polite">
        {pending ? "목소리를 보내고 있어요." : mine ? `내 목소리는 ‘${CHOICES[mine - 1]}’${mine === 2 ? "예요" : "이에요"}. 언제든 바꿀 수 있${me?.held ? "어요." : "고, 결과에는 몇 분 뒤에 반영돼요."}` : "선택은 언제든 바꿀 수 있어요."}
      </Sub>
      {mine && !pending && <HoldNotice />}
      {invite && me && !me.demographics && <div aria-live="polite">
        <Sub>나이대와 성별 통계에 내 의견도 더할까요?</Sub>
        <TextLink href="/me#demographics">내 프로필에 입력하기</TextLink>{" "}
        <TextButton type="button" onClick={() => setInvite(false)}>건너뛰기</TextButton>
      </div>}
      {error && <ErrorText role="alert">{error}</ErrorText>}
    </Speak>
  );
}
