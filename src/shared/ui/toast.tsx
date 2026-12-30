"use client";
import { useEffect, useState } from "react";
import styled from "styled-components";
import { takeToast } from "@/shared/lib/kept-toast";

/**
 * 방금 한 일이 됐다고 잠깐 알리는 창. 한 번에 하나만 보이고, 새 내용이 오면 바꾸고 시간을 다시 잰다.
 * 배치와 움직임의 값은 https://uiarc.dev/components/toast 화면에서 재어 참고했다.
 * 조상에 container-type이나 transform이 있으면 화면이 아니라 그 상자에 붙으므로 그런 상자 밖에 둔다.
 */
const Place = styled.div`
  position:fixed; inset:auto 0 calc(16px + env(safe-area-inset-bottom)) 0; z-index:10;
  display:flex; justify-content:center; padding:0 16px; pointer-events:none;
`;
const Card = styled.div`
  display:flex; align-items:flex-start; gap:10px; max-width:min(100%, 26rem); padding:12px 10px 12px 14px;
  border:1px solid var(--field); border-radius:20px; background:var(--surface); box-shadow:var(--shadow-floating);
  pointer-events:auto;
  & > svg { flex:none; margin-top:calc((var(--text-base) * 1.5 - 20px) / 2); color:var(--ink) }
  & > svg path { stroke:var(--surface) }
  [role=status] { flex:1; min-width:0; overflow-wrap:anywhere; font-weight:500; font-size:var(--text-base); line-height:1.5 }
  /* 누르는 자리는 넓게 두되 창이 그만큼 높아지지 않게 위아래로 당긴다. */
  button { flex:none; display:flex; align-items:center; justify-content:center; width:var(--tap); height:var(--tap); margin:-10px -4px -10px 0; border:0; background:none }
  &:not([data-open]) {
    opacity:0; transform:translateY(8px); pointer-events:none;
    transition:opacity .2s ease-out, transform .2s ease-out;
    button { visibility:hidden }
  }
  @media (prefers-reduced-motion:no-preference) {
    &[data-open] { animation:toast-in .3s cubic-bezier(.2,.8,.2,1) }
    &[data-open] > svg path { stroke-dasharray:1; animation:toast-check .3s .15s ease-out backwards }
    @keyframes toast-in { from { opacity:0; transform:translateY(16px) scale(.96) } }
    @keyframes toast-check { from { stroke-dashoffset:1 } }
  }
  @media (prefers-reduced-motion:reduce) {
    &:not([data-open]) { transform:none }
    &[data-open] { animation:toast-fade .2s ease-out }
    @keyframes toast-fade { from { opacity:0 } }
  }
`;

type Message = { text: string };
const SHOW_MS = 3500;
let show: ((message: Message) => void) | undefined;

/** 저장이나 삭제가 끝났을 때 부른다. 오류는 누른 단추 옆에 남겨야 하므로 여기에 넣지 않는다. */
export const toast = (text: string) => show?.({ text });

/** 레이아웃에 하나만 둔다. 읽어 주는 영역은 늘 두고 내용만 바꿔야 보조 기술이 알린다. */
export function Toaster() {
  const [message, setMessage] = useState<Message | null>(null);
  /* 닫히며 흐려지는 동안에도 글이 남아 있어야 창이 찌그러지지 않는다. */
  const [shown, setShown] = useState(message);
  const [held, setHeld] = useState(false);
  if (message && message !== shown) setShown(message);
  const close = () => { setHeld(false); setMessage(null); };
  useEffect(() => {
    show = setMessage;
    const kept = takeToast();
    if (kept) toast(kept);
    return () => { show = undefined; };
  }, []);
  useEffect(() => {
    if (!message || held) return;
    const timer = setTimeout(() => setMessage(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [message, held]);
  return (
    <Place>
      <Card data-open={message ? "" : undefined}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHeld(true); }} onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
        onTransitionEnd={(event) => { if (!message && event.target === event.currentTarget) setShown(null); }}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="10" fill="currentColor" />
          <path d="m6 10.4 2.7 2.7 5.3-6" pathLength="1" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div role="status">{shown?.text}</div>
        <button type="button" aria-label="닫기" onClick={close}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg>
        </button>
      </Card>
    </Place>
  );
}
