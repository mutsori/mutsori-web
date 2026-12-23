"use client";
import { useEffect, useRef, type PointerEvent } from "react";
import styled from "styled-components";
import { slideAt, slideEnd } from "@/shared/lib/slide";

/**
 * 밀어서 확인하는 단추. 잘못 눌러 보내는 일을 막고 싶은 한 가지 행동에 쓴다.
 * 모양과 움직임은 https://uiarc.dev/components/slide-to-confirm 의 공개 미리보기를 보고 잰 값을 참고해 새로 짰다. 유료 소스는 쓰지 않았다.
 * 실제 button이라 자판의 Enter와 Space로는 밀지 않고 바로 확인한다.
 * 밀기 어려운 사람이 있으므로 쓰는 곳은 onTap을 받아 눌러서 하는 방법을 따로 보여 줘야 한다.
 * 채움 색은 조상에서 --slide-color로 정한다.
 */
const Track = styled.button`
  --x:0px; --p:0;
  position:relative; display:flex; align-items:center; justify-content:center; width:100%; min-height:56px; margin-left:auto;
  padding:5px var(--space-4) 5px 58px; border:1px solid var(--line); border-radius:var(--radius-pill); background:var(--soft);
  font-size:var(--text-md); font-weight:500; line-height:1.25; text-align:center;
  /* 세로 스크롤은 브라우저에 맡기고 가로로 미는 것만 받는다. */
  touch-action:pan-y; user-select:none; -webkit-user-select:none; cursor:grab;
  [data-label] { opacity:calc(1 - var(--p) * 1.4) }
  [data-fill] { position:absolute; inset:4px auto 4px 4px; width:calc(var(--x) + 46px); border-radius:inherit; background:var(--slide-color, var(--ink)) }
  [data-knob] {
    position:absolute; left:4px; top:calc(50% - 23px); display:flex; align-items:center; justify-content:center; width:46px; height:46px;
    border:1px solid var(--field); border-radius:50%; background:var(--surface); color:var(--ink); box-shadow:0 1px 4px rgb(0 0 0 / 18%);
    transform:translateX(var(--x));
  }
  &[data-drag] { cursor:grabbing }
  &[data-drag] [data-knob] { scale:1.05 }
  &[aria-busy=true] { width:56px; padding:0; cursor:default }
  &[aria-busy=true] [data-label], &[aria-busy=true] [data-fill] { display:none }
  &[aria-busy=true] [data-knob] { transform:none }
  [data-spin] { animation:slide-spin .8s linear infinite }
  @keyframes slide-spin { to { rotate:1turn } }
  @media (prefers-reduced-motion:no-preference) {
    transition:width .3s cubic-bezier(.3,.9,.3,1);
    &:not([data-drag]) [data-knob] { transition:transform .3s cubic-bezier(.3,1.4,.5,1), scale .15s }
    &:not([data-drag]) [data-fill] { transition:width .3s cubic-bezier(.3,1.4,.5,1) }
  }
  /* 움직임을 줄이면 접지 않고 채운 채로 기다린다. */
  @media (prefers-reduced-motion:reduce) {
    &[aria-busy=true] { width:100% }
    &[aria-busy=true] [data-fill] { display:block; width:calc(100% - 8px) }
    &[aria-busy=true] [data-knob] { left:auto; right:4px }
  }
`;

const icon = { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function SlideToConfirm({ label, name, busy = false, onConfirm, onTap }: {
  /** 트랙에 보이는 글. */
  label: string;
  /** 보조 기술이 읽는 단추 이름. */
  name: string;
  /** 확인한 일을 처리하는 동안 true. false로 돌아오면 손잡이도 처음으로 돌아가 다시 밀 수 있다. */
  busy?: boolean;
  onConfirm: () => void;
  /** 밀지 않고 누르기만 했을 때. */
  onTap?: () => void;
}) {
  const track = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; from: number; travel: number; far: number } | null>(null);
  const done = useRef(false);
  /* 끄는 동안 매번 다시 그리지 않도록 자리는 CSS 변수로만 옮긴다. */
  const move = (x: number, travel: number) => {
    track.current?.style.setProperty("--x", `${x}px`);
    track.current?.style.setProperty("--p", travel > 0 ? String(x / travel) : "0");
  };
  const travel = () => (track.current?.clientWidth ?? 0) - 54;
  /** 손잡이를 살짝 튀겨 미는 것임을 알린다. */
  const nudge = () => {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    track.current?.querySelector("[data-knob]")?.animate([{ translate: "0" }, { translate: "14px" }, { translate: "0" }], { duration: 420, easing: "ease-out" });
  };
  const confirm = () => {
    if (done.current || busy) return;
    done.current = true;
    move(travel(), travel());
    try { navigator.vibrate?.(10); } catch { /* 진동이 없어도 된다 */ }
    onConfirm();
  };
  useEffect(() => {
    const timer = setTimeout(nudge, 400);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (busy) return;
    done.current = false;
    move(0, 0);
  }, [busy]);
  const end = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.drag;
    const result = cancelled ? "back" : slideEnd(event.clientX - d.from, d.far, d.travel);
    if (result === "confirm") return confirm();
    move(0, 0);
    if (result === "tap") { nudge(); onTap?.(); }
  };
  return (
    <Track ref={track} type="button" aria-label={name} aria-busy={busy}
      onPointerDown={(event) => {
        if (busy || done.current || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.drag = "";
        drag.current = { id: event.pointerId, from: event.clientX, travel: travel(), far: 0 };
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (!d || d.id !== event.pointerId) return;
        const moved = event.clientX - d.from;
        d.far = Math.max(d.far, Math.abs(moved));
        move(slideAt(moved, d.travel), d.travel);
      }}
      onPointerUp={(event) => end(event, false)}
      onPointerCancel={(event) => end(event, true)}
      /* 포인터로 누른 것은 위에서 다루고, 여기서는 detail이 0인 자판 입력만 받는다. */
      onClick={(event) => { if (event.detail === 0) confirm(); }}>
      <span data-label>{label}</span>
      <span data-fill />
      <span data-knob>
        {busy
          ? <svg {...icon} data-spin=""><path d="M10 3a7 7 0 1 1-7 7" /></svg>
          : <svg {...icon}><path d="m8 5 5 5-5 5" /></svg>}
      </span>
    </Track>
  );
}
