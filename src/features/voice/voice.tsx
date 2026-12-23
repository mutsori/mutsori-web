"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import type { Choice } from "@/entities/issue";
import { HoldNotice, useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { Button, buttonStyle, CheckIcon, ErrorText, Sub, subText, TextButton, TextLink, Toast, type ToastMessage } from "@/shared/ui";
import { forgetChoice, keepChoice, recallChoice } from "./pending";

const Speak = styled.section`
  border-bottom:1px solid var(--line); padding-bottom:18px; margin-top:-6px; container-type:inline-size;
  > [aria-live] { margin-top:var(--space-2) }
`;
const Status = styled.div`
  max-width:34rem; display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-4); margin-top:var(--space-2);
  /* 글이 남는 폭을 다 차지해 단추가 늘 오른쪽 끝에 있으므로 글이 바뀌어도 단추가 움직이지 않는다. */
  p { ${subText} flex:1 1 12rem }
  p[data-strong] { color:inherit; font-size:var(--text-base) }
`;
/**
 * 잠금을 풀고 다시 잠그는 단추. 두 글자를 한 칸에 겹쳐 두어 폭이 긴 쪽에 맞고, 누르면 글자만 바뀐다.
 * 방식은 https://uiarc.dev/components/action-swap 을 참고했다.
 */
const Swap = styled.button`
  ${buttonStyle}
  display:inline-grid; min-height:var(--tap); padding:0 var(--space-3); border-color:var(--field); font-size:var(--text-md);
  span { grid-area:1/1; display:inline-flex; align-items:center; justify-content:center; gap:6px; opacity:0 }
  span[data-on] { opacity:1 }
  @media (prefers-reduced-motion:no-preference) { span { transition:opacity .15s ease-out } }
`;
const Choices = styled.div`
  max-width:34rem; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:var(--space-2); margin-top:var(--space-2);
  button {
    --c:var(--unsure); position:relative; overflow-wrap:anywhere; min-height:50px; padding:var(--space-2) var(--space-1);
    border:2px solid var(--c); border-radius:var(--radius-control); background:var(--surface); font-weight:500; line-height:1.25;
  }
  [data-choice="1"] { --c:var(--yes) }
  [data-choice="2"] { --c:var(--no) }
  [aria-pressed=true] { font-weight:700; background:var(--c); color:var(--surface) }
  [data-choice="2"][aria-pressed=true] { color:var(--on-no) }
  /* 잠가도 고른 단추는 흐려지지 않아야 한다. */
  [aria-pressed=true]:disabled { opacity:1 }
  /* 체크를 모서리에 띄워 두어 글자 자리와 단추 크기가 그대로다. */
  svg { position:absolute; top:.2em; right:.3em; width:.8em; height:.8em }
  @media (prefers-reduced-motion:no-preference) { button { transition:opacity .15s ease-out } }
  /* 글자를 키워 세 개가 한 줄에 들어가지 않으면 세로로 놓는다. */
  @container (max-width:19rem) { grid-template-columns:1fr }
`;

const CHOICES = ["찬성", "반대", "잘 모르겠음"];
const named = (choice: Choice) => `‘${CHOICES[choice - 1]}’${choice === 2 ? "로" : "으로"}`;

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
  /** 낸 뒤에는 잠가 두고, ‘다시 고르기’를 눌러야 풀린다. */
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const choices = useRef<HTMLDivElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  /* 누른 단추가 잠기거나 사라지면 초점을 잃으므로 다음에 갈 곳을 적어 두고 그린 뒤에 옮긴다. */
  const focusTo = useRef<Choice | "again" | null>(null);
  /* 잠기거나 풀린 직후에 같은 자리를 또 눌러 바로 되돌아가지 않게 그때를 적어 둔다. */
  const toggledAt = useRef(0);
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
  useEffect(() => {
    const target = focusTo.current === "again" ? again.current : focusTo.current && choices.current?.querySelector<HTMLButtonElement>(`[data-choice="${focusTo.current}"]:enabled`);
    if (!target) return;
    focusTo.current = null;
    target.focus({ preventScroll: true });
  });
  const lock = () => { setOpen(false); focusTo.current = "again"; toggledAt.current = performance.now(); };

  async function speak(choice: Choice) {
    const next = encodeURIComponent(path);
    if (me === null || (me && !me.residence)) {
      keepChoice(issue, choice);
      return router.push(`/${me ? "welcome" : "login"}?next=${next}`);
    }
    forgetChoice();
    setOffer(null);
    setError("");
    if (choice === saved) return lock();
    setPending(choice);
    const result = await send("POST", "/api/voice", { issue, choice, baseRevision: me?.revisions[issue] ?? 0, device: deviceTraits() });
    if (result.error !== undefined) {
      if (result.status === 401) return router.push(`/login?next=${next}`);
      if (result.status === 409 && result.code === "revision") await refresh();
      if (result.code === "residence") return router.push(`/welcome?next=${next}`);
      setError(result.error);
      setOpen(true);
      focusTo.current = choice;
    } else {
      if (me && !me.demographics && !Object.keys(me.voices).length) setInvite(true);
      await refresh();
      setToast({ title: `${named(choice)} 목소리를 냈어요`, detail: me?.held ? undefined : "결과에는 몇 분 뒤에 반영돼요." });
      lock();
    }
    setPending(null);
  }

  const asking = offer !== null && !pending;
  const locked = saved !== undefined && !open && !pending;
  const said = locked && !asking;
  return (
    <>
    <Speak id="speak" tabIndex={-1}>
      <h2>목소리 내기</h2>
      <Choices ref={choices}>
        {CHOICES.map((label, k) => (
          <button key={label} type="button" data-choice={k + 1} aria-pressed={mine === k + 1} disabled={me === undefined || pending !== null || locked} onClick={() => speak((k + 1) as Choice)}>
            {label}{locked && saved === k + 1 && <CheckIcon />}
          </button>
        ))}
      </Choices>
      <Status>
        {/* 낸 사실은 토스트가 읽어 주므로 남는 줄은 다시 읽지 않게 한다. */}
        <p aria-live={said ? "off" : "polite"} data-strong={asking || said || undefined}>
          {pending ? "목소리를 보내고 있어요." : offer ? `아까 고른 ${named(offer)} 목소리를 낼까요?` : !saved ? "선택은 언제든 바꿀 수 있어요." : open ? "바꿀 의견을 골라 주세요." : `‘${CHOICES[saved - 1]}’${saved === 2 ? "를" : "을"} 골랐어요.`}
        </p>
        {asking && <>
          <Button type="button" data-variant="solid" onClick={() => speak(offer!)}>목소리 내기</Button>
          <TextButton type="button" onClick={() => { forgetChoice(); setOffer(null); }}>취소</TextButton>
        </>}
        {saved !== undefined && !pending && !asking && (
          <Swap ref={again} type="button" onClick={(event) => {
            /* 자판은 detail이 0이라 막지 않는다. */
            if (event.detail > 0 && event.timeStamp - toggledAt.current < 300) return;
            toggledAt.current = event.timeStamp;
            setOpen(!open);
          }}>
            <span data-on={open ? undefined : ""} aria-hidden={open}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 7.5h9v6h-9zM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5" /></svg>
              다시 고르기
            </span>
            <span data-on={open ? "" : undefined} aria-hidden={!open}>그대로 두기</span>
          </Swap>
        )}
      </Status>
      {mine && !pending && <HoldNotice />}
      {invite && me && !me.demographics && <div aria-live="polite">
        <Sub>나이대와 성별 통계에 내 의견도 더할까요?</Sub>
        <TextLink href="/me#demographics">내 프로필에 입력하기</TextLink>{" "}
        <TextButton type="button" onClick={() => setInvite(false)}>건너뛰기</TextButton>
      </div>}
      {error && <ErrorText role="alert">{error}</ErrorText>}
    </Speak>
    {/* Speak는 container라 안에 두면 화면 아래가 아니라 이 구역에 붙는다. */}
    <Toast message={toast} onClose={() => setToast(null)} />
    </>
  );
}
