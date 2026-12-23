"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import type { Choice } from "@/entities/issue";
import { HoldNotice, useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { buttonStyle, CheckIcon, ErrorText, SlideToConfirm, Sub, subText, TextButton, TextLink } from "@/shared/ui";
import { forgetChoice, keepChoice, recallChoice } from "./pending";

const Speak = styled.section`
  position:relative; border-bottom:1px solid var(--line); padding-bottom:18px; margin-top:-6px; container-type:inline-size;
  > [aria-live] { margin-top:var(--space-2) }
  /* 상태는 여기서 한 번만 읽어 주고 보이는 글에는 aria-live를 두지 않는다. */
  > [role=status] { position:absolute; width:1px; height:1px; margin:0; overflow:hidden; clip-path:inset(50%); white-space:nowrap }
`;
/** 단추 아래 자리. 고르기 전, 미는 중, 낸 뒤에 높이가 같아 아래 화면이 밀리지 않는다. */
const Stage = styled.div`
  --slide-color:var(--unsure);
  max-width:34rem; margin-top:var(--space-2);
  &[data-pick="1"] { --slide-color:var(--yes) }
  &[data-pick="2"] { --slide-color:var(--no) }
`;
const Main = styled.div`
  position:relative; display:flex; align-items:center; min-height:56px;
  p { ${subText} }
  p[data-strong] { color:inherit; font-size:var(--text-base) }
  p[data-done] { display:flex; align-items:center; gap:var(--space-2); font-weight:700 }
  p[data-done] svg { flex:none }
  /* 보내는 동안 접힌 손잡이 왼쪽에 둔다. */
  [data-sending] { position:absolute; right:68px; max-width:calc(100% - 68px); ${subText} }
  @media (prefers-reduced-motion:no-preference) {
    [data-slide] { animation:voice-in .15s ease-out }
    [data-sending] { animation:voice-in .2s .15s ease-out backwards }
    [data-fresh] svg path { stroke-dasharray:1; animation:voice-check .35s .1s ease-out backwards }
    @keyframes voice-in { from { opacity:0 } }
    @keyframes voice-check { from { stroke-dashoffset:1 } }
  }
  /* 움직임을 줄이면 손잡이가 접히지 않으므로 글이 겹치지 않게 감춘다. 보내는 중인 것은 상태 영역이 읽어 준다. */
  @media (prefers-reduced-motion:reduce) { [data-sending] { display:none } }
  [data-slide] { width:100% }
`;
const Below = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0 var(--space-3); min-height:var(--tap); margin-top:var(--space-2);
  [data-easy] { font-size:var(--text-sm) }
`;
/**
 * 잠금을 풀고 다시 잠그는 단추. 두 글자를 한 칸에 겹쳐 두어 폭이 긴 쪽에 맞고, 누르면 글자와 자물쇠 고리만 바뀐다.
 * 방식은 https://uiarc.dev/components/action-swap 을 참고했다.
 */
const Swap = styled.button`
  ${buttonStyle}
  gap:6px; min-height:var(--tap); margin-left:auto; padding:0 var(--space-3); border-color:var(--field); font-size:var(--text-md);
  svg { flex:none; overflow:visible }
  [data-shackle] { transform-box:view-box; transform-origin:5.5px 7.5px }
  &[data-open] [data-shackle] { transform:rotate(-24deg) }
  b { display:inline-grid; font-weight:inherit }
  b span { grid-area:1/1; opacity:0 }
  b span[data-on] { opacity:1 }
  @media (prefers-reduced-motion:no-preference) {
    b span { transition:opacity .15s ease-out }
    [data-shackle] { transition:transform .25s cubic-bezier(.3,1.6,.5,1) }
    /* 방금 냈을 때는 단추가 새로 그려지므로 잠기는 움직임을 따로 준다. */
    &[data-fresh] [data-shackle] { animation:voice-lock .25s .25s cubic-bezier(.3,1.6,.5,1) backwards }
    @keyframes voice-lock { from { transform:rotate(-24deg) } }
  }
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
  svg { position:absolute; top:.15em; right:.2em; width:.7em; height:.7em }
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
  /** 골랐지만 아직 보내지 않은 것. 밀어야 보낸다. */
  const [picked, setPicked] = useState<Choice | null>(null);
  const [pending, setPending] = useState<Choice | null>(null);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState(false);
  /** 낸 뒤에는 잠가 두고, ‘다시 고르기’를 눌러야 풀린다. */
  const [open, setOpen] = useState(false);
  /** 이번에 들어와서 낸 것인지. 새로고침한 뒤에는 움직임과 반영 안내를 보이지 않는다. */
  const [fresh, setFresh] = useState(false);
  /** 트랙을 밀지 않고 눌렀으면 눌러서 내는 방법을 보여 준다. */
  const [easy, setEasy] = useState(false);
  const choices = useRef<HTMLDivElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  /* 누른 단추가 잠기거나 사라지면 초점을 잃으므로 다음에 갈 곳을 적어 두고 그린 뒤에 옮긴다. */
  const focusTo = useRef<Choice | "again" | null>(null);
  /* 잠기거나 풀린 직후에 같은 자리를 또 눌러 바로 되돌아가지 않게 그때를 적어 둔다. */
  const toggledAt = useRef(0);
  const sending = useRef(false);
  const ready = Boolean(me?.residence);
  const saved = me?.voices[issue];

  // 로그인이나 동네 고르기를 마치고 돌아오면 아까 민 선택을 고른 채로 되살린다. 보내는 것은 다시 밀어야 한다.
  useEffect(() => {
    if (!ready) return;
    const kept = recallChoice(issue);
    if (!kept) return;
    if (kept === saved) return forgetChoice();
    setPicked(kept);
    setOpen(true);
  }, [ready, saved, issue]);
  useEffect(() => {
    const target = focusTo.current === "again" ? again.current : focusTo.current && choices.current?.querySelector<HTMLButtonElement>(`[data-choice="${focusTo.current}"]:enabled`);
    if (!target) return;
    focusTo.current = null;
    target.focus({ preventScroll: true });
  });
  const lock = () => { setOpen(false); setPicked(null); focusTo.current = "again"; toggledAt.current = performance.now(); };

  function pick(choice: Choice) {
    forgetChoice();
    setError("");
    if (choice === saved) return lock();
    setPicked(choice);
  }

  async function speak(choice: Choice) {
    if (sending.current || me === undefined) return;
    const next = encodeURIComponent(path);
    if (me === null || !me.residence) {
      keepChoice(issue, choice);
      return router.push(`/${me ? "welcome" : "login"}?next=${next}`);
    }
    sending.current = true;
    forgetChoice();
    setError("");
    setPending(choice);
    const result = await send("POST", "/api/voice", { issue, choice, baseRevision: me.revisions[issue] ?? 0, device: deviceTraits() });
    sending.current = false;
    if (result.error !== undefined) {
      if (result.status === 401) return router.push(`/login?next=${next}`);
      if (result.status === 409 && result.code === "revision") await refresh();
      if (result.code === "residence") return router.push(`/welcome?next=${next}`);
      setError(result.error);
      setOpen(true);
      focusTo.current = choice;
    } else {
      if (!me.demographics && !Object.keys(me.voices).length) setInvite(true);
      await refresh();
      setFresh(true);
      lock();
    }
    setPending(null);
  }

  const locked = saved !== undefined && !open && !pending;
  const shown = pending ?? picked ?? saved;
  const sliding = pending ?? (picked !== saved ? picked : null);
  return (
    <Speak id="speak" tabIndex={-1}>
      <h2>목소리 내기</h2>
      <Choices ref={choices}>
        {CHOICES.map((label, k) => (
          <button key={label} type="button" data-choice={k + 1} aria-pressed={shown === k + 1} disabled={me === undefined || pending !== null || locked} onClick={() => pick((k + 1) as Choice)}>
            {label}{locked && saved === k + 1 && <CheckIcon />}
          </button>
        ))}
      </Choices>
      <Stage data-pick={shown}>
        <Main>
          {sliding ? (
            <>
              {pending && <span data-sending>목소리를 보내고 있어요.</span>}
              <div data-slide>
                <SlideToConfirm label={`밀어서 ‘${CHOICES[sliding - 1]}’ 목소리 내기`} name={`${named(sliding)} 목소리 내기`} busy={pending !== null}
                  onConfirm={() => speak(sliding)} onTap={() => setEasy(true)} />
              </div>
            </>
          ) : locked ? (
            <div data-fresh={fresh ? "" : undefined}>
              <p data-strong data-done><CheckIcon />{named(saved)} 목소리를 냈어요</p>
              {fresh && !me?.held && <p>결과에는 몇 분 뒤에 반영돼요.</p>}
            </div>
          ) : <p data-strong={saved ? "" : undefined}>{saved ? "바꿀 의견을 골라 주세요." : "하나를 고르고 밀어서 목소리를 내요."}</p>}
        </Main>
        <Below>
          {/* 밀기 어려운 사람을 위한 길. 트랙을 눌러 본 뒤에 보이고, 자판으로는 트랙에서 바로 낼 수 있다. */}
          {sliding && easy && !pending && <TextButton type="button" data-easy onClick={() => speak(sliding)}>밀기 어려우면 눌러서 내기</TextButton>}
          {saved !== undefined && !pending && (
            <Swap ref={again} type="button" data-open={open ? "" : undefined} data-fresh={fresh ? "" : undefined} onClick={(event) => {
              /* 자판은 detail이 0이라 막지 않는다. */
              if (event.detail > 0 && event.timeStamp - toggledAt.current < 300) return;
              toggledAt.current = event.timeStamp;
              if (!open) { setFresh(false); return setOpen(true); }
              forgetChoice();
              lock();
            }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3.5 7.5h9v6h-9z" /><path data-shackle d="M5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5" />
              </svg>
              <b>
                <span data-on={open ? undefined : ""} aria-hidden={open}>다시 고르기</span>
                <span data-on={open ? "" : undefined} aria-hidden={!open}>그대로 두기</span>
              </b>
            </Swap>
          )}
        </Below>
      </Stage>
      <p role="status">
        {pending ? "목소리를 보내고 있어요." : sliding ? `‘${CHOICES[sliding - 1]}’${sliding === 2 ? "를" : "을"} 골랐어요. 아래 단추를 밀거나 눌러서 목소리를 내요.` : locked && fresh ? `${named(saved)} 목소리를 냈어요` : ""}
      </p>
      {saved && !pending && <HoldNotice />}
      {invite && me && !me.demographics && <div aria-live="polite">
        <Sub>나이대와 성별 통계에 내 의견도 더할까요?</Sub>
        <TextLink href="/me#demographics">내 프로필에 입력하기</TextLink>{" "}
        <TextButton type="button" onClick={() => setInvite(false)}>건너뛰기</TextButton>
      </div>}
      {error && <ErrorText role="alert">{error}</ErrorText>}
    </Speak>
  );
}
