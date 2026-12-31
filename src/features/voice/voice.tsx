"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { CHOICES, refreshResults, type Choice } from "@/entities/issue";
import { HoldNotice, useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { track } from "@/shared/lib/track";
import { buttonStyle, CheckIcon, SlideToConfirm, TextButton, WaitText } from "@/shared/ui";
import { deviceTraits } from "./device";
import { finishGuide, needsGuide, promptChoice, watchGuide } from "./guide";
import { JoinModal } from "./join-modal";
import { forgetChoice, keepChoice, useKept } from "./kept-store";

const Speak = styled.section`
  position:relative; border-bottom:1px solid var(--line); padding-bottom:18px; margin-top:-6px; container-type:inline-size;
  /* 상태는 여기서 한 번만 읽어 주고 보이는 글에는 aria-live를 두지 않는다. */
  > [role=status] { position:absolute; width:1px; height:1px; margin:0; overflow:hidden; clip-path:inset(50%); white-space:nowrap }
`;
/**
 * 단추 아래 자리. 고르기 전, 고른 뒤, 보내는 중, 낸 뒤 모두 같은 크기의 알약 하나와 그 아래 한 줄이라
 * 상태가 바뀌어도 아래 화면이 밀리지 않고 글의 높이도 그대로다.
 */
const Stage = styled.div`
  --slide-color:var(--unsure); --slide-on:var(--surface);
  margin-top:var(--space-2);
  &[data-pick="1"] { --slide-color:var(--yes) }
  &[data-pick="2"] { --slide-color:var(--no); --slide-on:var(--on-no) }
  @media (prefers-reduced-motion:no-preference) {
    [data-in] { animation:voice-in .15s ease-out }
    @keyframes voice-in { from { opacity:0 } }
  }
`;
/** 밀기 트랙과 크기, 테두리, 글자가 같은 알약. 누르는 것이 아니라 고르기 전의 안내를 담는다. */
const Pill = styled.p`
  &[data-guide] {
    position:relative; height:56px; padding:0 12px 0 72px; touch-action:pan-y; user-select:none;
    svg { position:absolute; left:4px; opacity:.52; filter:drop-shadow(0 1px 2px rgb(0 0 0 / 18%)) }
  }
  display:flex; align-items:center; justify-content:center; gap:var(--space-2); min-height:56px; padding:5px var(--space-4);
  border:1px solid var(--line); border-radius:var(--radius-pill); background:var(--soft); color:var(--sub);
  /* 글자 크기와 줄 높이는 밀기와 같아야 글의 높이가 1px도 어긋나지 않는다. */
  font-size:min(var(--text-md), 21px); font-weight:500; line-height:1.12; text-align:center; text-wrap:balance;
`;
/** 아직 내 화면에만 있는 의견을 집계에 넣으러 가는 단추. 알약과 자리와 크기가 같아 화면이 밀리지 않는다. */
const Join = styled.button`
  ${buttonStyle}
  width:100%; min-height:56px; padding:5px var(--space-4); border-radius:var(--radius-pill);
  font-size:min(var(--text-md), 21px); line-height:1.12; text-align:center; text-wrap:balance;
`;
/** 알약 아래 한 줄. 왼쪽 칸의 글은 자기 칸 안에서 줄을 바꾸고 오른쪽 단추 자리는 움직이지 않는다. */
const Below = styled.div`
  display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:var(--space-3); min-height:var(--tap); margin-top:var(--space-2);
  p, a, [data-easy] { font-size:var(--text-sm); line-height:1.3 }
  p { color:var(--sub) }
  p[role=alert] { color:var(--error) }
  a, [data-easy] { justify-content:flex-start; text-align:left }
  /* 좁으면 글 칸이 너무 좁아 오류가 서너 줄이 되므로 처음부터 두 줄로 나눠 둔다. 단추가 없을 때도 그 줄은 비워 둔다. */
  @container (max-width:19rem) { grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(2.4rem,auto) var(--tap); gap:0; justify-items:start }
  /* 휴대폰에서 글자를 두 배로 키우면 가장 긴 오류가 네 줄까지 간다. */
  @container (max-width:12rem) { grid-template-rows:minmax(4.6rem,auto) var(--tap) }
`;
/**
 * 잠금을 풀고 다시 잠그는 단추. 두 글자를 한 칸에 겹쳐 두어 폭이 긴 쪽에 맞고, 누르면 글자와 자물쇠 고리만 바뀐다.
 * 방식은 https://uiarc.dev/components/action-swap 을 참고했다.
 */
const Swap = styled.button`
  ${buttonStyle}
  gap:6px; grid-column:2; min-height:var(--tap); padding:0 var(--space-3); border-color:var(--field); font-size:var(--text-md);
  @container (max-width:19rem) { grid-column:1; grid-row:2; justify-self:end }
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
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:var(--space-2); margin-top:var(--space-2);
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

const named = (choice: Choice) => `‘${CHOICES[choice - 1]}’${choice === 2 ? "로" : "으로"}`;

/** 모달은 막대가 움직인 것을 본 뒤에 띄운다. */
const JOIN_DELAY = 900;

export function Voice({ issue }: { issue: number }) {
  const { me, refresh, patch, failed } = useMe();
  const router = useRouter();
  const path = usePathname();
  /** 골랐지만 아직 보내지 않은 것. 밀어야 보낸다. */
  const [picked, setPicked] = useState<Choice | null>(null);
  const [pending, setPending] = useState<Choice | null>(null);
  const [error, setError] = useState("");
  /** 낸 뒤에는 잠가 두고, ‘다시 고르기’를 눌러야 풀린다. */
  const [open, setOpen] = useState(false);
  /** 이번에 들어와서 밀어 낸 것인지. 새로고침한 뒤에는 움직임과 알림이 없다. */
  const [said, setSaid] = useState(false);
  /** 트랙을 밀지 않고 눌렀으면 눌러서 내는 방법을 보여 준다. */
  const [easy, setEasy] = useState(false);
  const choices = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  /* 누른 단추가 잠기거나 사라지면 초점을 잃으므로 다음에 갈 곳을 적어 두고 그린 뒤에 옮긴다. */
  const focusTo = useRef<Choice | "again" | "join" | null>(null);
  /* 잠기거나 풀린 직후에 같은 자리를 또 눌러 바로 되돌아가지 않게 그때를 적어 둔다. */
  const toggledAt = useRef(0);
  const sending = useRef(false);
  /** 밀기는 민 순간 스스로 도는 모습이 된다. 보내지 않고 끝난 때에는 새로 그려 처음 모습으로 돌린다. */
  const [slideKey, setSlideKey] = useState(0);
  const ready = Boolean(me?.residence && me.demographics);
  const saved = me?.voices[issue];
  /** 로그인과 가입을 마치기 전에 밀어 이 브라우저에 남겨 둔 의견. */
  const { choices: keptAll, flushed, sent } = useKept();
  const kept = me === undefined ? undefined : keptAll[issue];
  /** 가입을 마치고 돌아와 자동으로 보내는 중인지. */
  const flushing = ready && kept !== undefined && saved === undefined && !flushed;
  /* 자동으로 보내지 못했거나 이미 다른 의견을 낸 계정이면 고른 채로만 되살린다. 다시 밀어야 보낸다. */
  const restored = ready && !flushing && kept !== undefined && kept !== saved ? kept : null;
  /** 아직 내 화면에만 있다. 고른 단추와 ‘통계에 내 목소리 반영하기’만 보이고, ‘다시 고르기’를 눌러야 풀린다. */
  const parked = !ready && kept !== undefined && !open && !picked;
  const [join, setJoin] = useState(false);
  const joinButton = useRef<HTMLButtonElement>(null);
  const joinTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(joinTimer.current), []);

  useEffect(() => {
    const target = focusTo.current === "join" ? joinButton.current : focusTo.current === "again" ? again.current
      : focusTo.current && choices.current?.querySelector<HTMLButtonElement>(`[data-choice="${focusTo.current}"]:enabled`);
    if (!target) return;
    focusTo.current = null;
    target.focus({ preventScroll: true });
  });
  // 로그인하러 떠났다가 뒤로 가기로 되살아난 화면에서 밀기가 도는 채로 남지 않게 한다.
  useEffect(() => {
    const back = (event: PageTransitionEvent) => { if (event.persisted) setSlideKey((k) => k + 1); };
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);
  const lock = () => { setOpen(false); setPicked(null); focusTo.current = "again"; toggledAt.current = performance.now(); };

  function pick(choice: Choice) {
    /* 가입 전이면 새로 밀기 전까지 앞서 민 것을 남겨 둔다. */
    if (guide) finishGuide();
    choices.current?.getAnimations().forEach(animation => animation.cancel());
    if (ready) forgetChoice(issue);
    setError("");
    setPicked(choice);
  }

  async function speak(choice: Choice) {
    if (sending.current || me === undefined) return setSlideKey((k) => k + 1);
    const next = encodeURIComponent(path);
    if (me === null || !me.residence || !me.demographics) {
      keepChoice(issue, choice);
      setError("");
      setPicked(null);
      setOpen(false);
      if (me) return router.push(`/welcome?next=${next}`);
      /* 이동하지 않는다. 전체 의견에 내 의견이 더해지는 것을 본 뒤에 로그인을 권한다. */
      track("guest_voice");
      focusTo.current = "join";
      clearTimeout(joinTimer.current);
      joinTimer.current = setTimeout(() => setJoin(true), JOIN_DELAY);
      return;
    }
    /* 되살린 선택은 지우면 사라지므로 고른 것으로 옮겨 둔다. 실패해도 고른 채로 남는다. */
    setPicked(choice);
    forgetChoice(issue);
    setError("");
    /* 이미 낸 의견과 같으면 바뀔 것이 없으니 보내지 않고 다시 잠근다. */
    if (choice === saved) { setSaid(true); return lock(); }
    sending.current = true;
    setPending(choice);
    const result = await send<{ revision?: number; held?: boolean }>("POST", "/api/voice", { issue, choice, baseRevision: me.revisions[issue] ?? 0, device: deviceTraits() });
    sending.current = false;
    if (result.error !== undefined) {
      /* 로그인이 풀렸거나 가입 단계가 남았으면 다녀온 뒤에 보내도록 남겨 둔다. */
      const leave = result.status === 401 ? "login" : result.code === "residence" || result.code === "demographics" ? "welcome" : null;
      if (leave) { keepChoice(issue, choice); return router.push(`/${leave}?next=${next}`); }
      if (result.status === 409 && result.code === "revision") await refresh();
      setError(result.error);
      setOpen(true);
      focusTo.current = choice;
    } else {
      const { revision, held } = result.data ?? {};
      /* 응답에 든 값만으로 고칠 수 있으면 내 정보를 통째로 다시 받지 않는다. 보류 상태가 달라졌으면 까닭까지 알아야 해서 다시 받는다. */
      if (typeof revision === "number" && held === Boolean(me.held)) patch((now) => ({ ...now, voices: { ...now.voices, [issue]: choice }, revisions: { ...now.revisions, [issue]: revision } }));
      else await refresh();
      setSaid(true);
      lock();
      // 내 의견이 더해진 결과만 다시 받는다. 기다리지 않으며, 받지 못하면 전 결과가 그대로 남는다. 보류된 의견은 결과를 바꾸지 않는다.
      if (!held) refreshResults(issue);
    }
    setPending(null);
  }

  const going = pending ?? (flushing ? kept : null);
  const locked = saved !== undefined && !open && !going && !restored;
  const chosen = picked ?? restored;
  /* 풀어 둔 동안에는 낸 의견을 채우지 않고 체크만 남긴다. 그래야 같은 의견을 다시 고른 것이 눈에 보인다. */
  const shown = going ?? chosen ?? (parked ? kept : locked ? saved : undefined);
  const sliding = going ?? chosen;
  const tone = sliding ?? (parked ? kept : saved);
  /* 자동으로 보낸 것도 이번에 낸 것으로 알린다. */
  const fresh = said || sent.includes(issue);
  /* 자동 전송이 끝났는데 남아 있으면 보내지 못한 것이다. */
  const unsent = restored !== null && saved === undefined && !picked && !pending;
  const shownError = error || (unsent ? "통계에 반영하지 못했어요. 다시 밀어 주세요." : "");
  const unlocked = open || restored !== null;
  /* 체크로 알리는 의견. 가입 전에는 내 화면에 남겨 둔 것이다. */
  const marked = saved ?? (ready ? undefined : kept);
  const guide = !shown && !going && !failed && needsGuide(me, keptAll);
  useEffect(() => {
    if (guide) return watchGuide(group.current!, choices.current!);
  }, [guide, issue]);
  return (
    <Speak id="speak" tabIndex={-1}>
      <h2>목소리 내기</h2>
      <div ref={group}>
        <Choices ref={choices}>
          {CHOICES.map((label, k) => (
            <button key={label} type="button" data-choice={k + 1} aria-pressed={shown === k + 1}
              aria-label={saved === k + 1 ? `${label}, 지금 낸 의견` : marked === k + 1 ? `${label}, 아직 내 화면에만 있는 의견` : undefined}
              disabled={me === undefined || going !== null || locked || parked} onClick={() => pick((k + 1) as Choice)}>
              {label}{marked === k + 1 && <CheckIcon />}
            </button>
          ))}
        </Choices>
        <Stage data-pick={tone}>
          {/* 고름, 보내는 중, 낸 뒤를 같은 밀기 하나가 이어서 그린다. 자리를 바꾸거나 새로 그리면 움직임이 끊긴다. */}
          {parked ? (
            /* 낸 것처럼 보이면 그대로 떠나므로 완료 모습 대신 할 일을 단추로 둔다. */
            me ? <Join as={Link} data-in data-variant="solid" href={`/welcome?next=${encodeURIComponent(path)}`}>통계에 내 목소리 반영하기</Join>
              : <Join ref={joinButton} data-in data-variant="solid" type="button" onClick={() => setJoin(true)}>통계에 내 목소리 반영하기</Join>
          ) : sliding || locked ? (
            <div data-in={marked ? "" : undefined}>
              <SlideToConfirm key={slideKey} phase={going ? "pending" : locked ? "done" : "idle"}
                label={`밀어서 ‘${CHOICES[tone! - 1]}’ 목소리 내기`} name={`${named(tone!)} 목소리 내기`}
                pendingLabel="보내고 있어요" doneLabel={`${named(tone!)} 목소리를 냈어요`}
                onConfirm={() => speak(tone!)} onTap={() => { setEasy(true); setError(""); }} />
            </div>
          ) : marked ? <Pill data-in>바꿀 의견을 골라 주세요.</Pill> : (
            <Pill data-guide="" onPointerDown={event => {
              if (event.isPrimary && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
            }} onPointerUp={event => {
              if (event.currentTarget.hasPointerCapture(event.pointerId) && me !== undefined && !me?.held)
                promptChoice(choices.current!);
            }}>
              <svg aria-hidden="true" width="46" height="46" viewBox="-23 -23 46 46">
                <circle r="23" fill="var(--surface)" stroke="var(--field)" strokeOpacity=".32" />
                <path d="M-4 -7 2 0 -4 7" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              하나를 고르고 밀어서 목소리를 내요.
            </Pill>
          )}
        </Stage>
      </div>
      <Below>
        {/* 왼쪽 칸에는 한 번에 하나만 둔다. 줄이 늘면 아래 화면이 밀린다. */}
        {failed ? <TextButton type="button" data-easy onClick={refresh}>내 정보를 불러오지 못했어요. 다시 시도하기</TextButton>
          : shownError ? <p role="alert"><WaitText>{shownError}</WaitText></p>
          : parked ? <p>아직 내 화면에만 있어요.</p>
          /* 밀기 어려운 사람을 위한 길. 트랙을 눌러 본 뒤에 보이고, 자판으로는 트랙에서 바로 낼 수 있다. */
          : sliding && easy && !going ? <TextButton type="button" data-easy onClick={() => speak(sliding)}>밀기 어려우면 눌러서 내기</TextButton>
          : <span />}
        {(saved !== undefined || (!ready && kept !== undefined)) && !going && (
          <Swap ref={again} type="button" data-open={unlocked ? "" : undefined} data-fresh={fresh && saved !== undefined ? "" : undefined} onClick={(event) => {
            /* 자판은 detail이 0이라 막지 않는다. */
            if (event.detail > 0 && event.timeStamp - toggledAt.current < 300) return;
            toggledAt.current = event.timeStamp;
            setError("");
            if (!unlocked) { setSaid(false); return setOpen(true); }
            /* 가입 전에는 내 화면에 남겨 둔 의견으로 돌아간다. */
            if (ready) forgetChoice(issue);
            lock();
          }}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3.5 7.5h9v6h-9z" /><path data-shackle d="M5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5" />
            </svg>
            <b>
              <span data-on={unlocked ? undefined : ""} aria-hidden={unlocked}>다시 고르기</span>
              <span data-on={unlocked ? "" : undefined} aria-hidden={!unlocked}>그대로 두기</span>
            </b>
          </Swap>
        )}
      </Below>
      <p role="status">
        {going ? "목소리를 보내고 있어요." : sliding ? `‘${CHOICES[sliding - 1]}’${sliding === 2 ? "를" : "을"} 골랐어요. 아래 단추를 밀거나 눌러서 목소리를 내요.`
          : parked ? `‘${CHOICES[kept - 1]}’${kept === 2 ? "는" : "은"} 아직 내 화면에만 있어요. ${me ? "가입을 마치면" : "로그인하면"} 통계에 반영해요.`
          : locked && fresh ? `${named(saved)} 목소리를 냈어요` : ""}
      </p>
      <JoinModal open={join} next={path} onDismiss={() => setJoin(false)} onKakao={() => track("join_kakao")} />
      {/* 계정 상태라 낸 것과 상관없이 늘 같은 자리에 둔다. 보내는 동안 사라졌다 나타나면 화면이 밀린다. */}
      <HoldNotice />
    </Speak>
  );
}
