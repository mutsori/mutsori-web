"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styled from "styled-components";

/**
 * 덧붙이는 한마디를 ⓘ 단추 뒤에 둔다(toggletip). 화면 위에 뜨므로 다른 것을 밀지 않는다.
 * 터치 기기에는 올려 두기가 없으므로 실제 단추를 눌러 열고, 다시 누르거나 바깥을 누르거나 Esc, Tab으로 나가면 닫힌다.
 * 마우스는 올려도 열리고, 말풍선이 단추와 같은 상자에 이어져 있어 말풍선으로 옮겨도 닫히지 않는다.
 * 초점만으로는 열지 않는다. 누를 때의 초점과 겹쳐 열렸다가 바로 닫히기 때문이다.
 * 내용은 비어 있던 role=status 영역에 열 때 채워 보조 기술이 읽게 한다. aria-describedby는 쓰지 않는다.
 * 줄 안에서는 아이콘 크기(16px)만 차지하고 누르는 자리는 44px이다. 아래 단추를 가리지 않게 위로 연다.
 * 동작은 https://carbondesignsystem.com/components/toggletip/usage/ 와 https://inclusive-components.design/tooltips-toggletips/ 를,
 * 모양은 https://uiarc.dev/components/tooltip 의 공개 미리보기에서 잰 값을 참고해 새로 짰다.
 */
const Box = styled.span`
  position:relative; display:inline-flex; flex:none; width:16px; height:16px;
  button { position:absolute; inset:-14px; display:flex; align-items:center; justify-content:center; border:0; border-radius:50%; background:none; color:var(--sub) }
  /* 단추와 말풍선 사이의 틈(8px)도 이 영역에 넣어 마우스가 지나가는 동안 닫히지 않게 한다. */
  [role=status] { position:absolute; right:-14px; bottom:100%; z-index:5; width:max-content; max-width:min(288px, 100vw - 32px); padding-bottom:8px }
  [role=status] > span {
    position:relative; display:block; padding:8px 12px; border-radius:14px; background:var(--ink); color:var(--surface); box-shadow:0 10px 28px -8px rgb(0 0 0 / 45%);
    font-size:var(--text-sm); font-weight:400; line-height:1.3; text-align:left; transform-origin:calc(100% - 22px) 100%;
  }
  /* 꼬리. 화면 가장자리에 걸려 말풍선을 옮겨도(--nudge) 단추를 가리키게 반대로 되돌린다. */
  [role=status] > span::after { content:""; position:absolute; right:calc(17px + var(--nudge, 0px)); bottom:-4px; width:10px; height:10px; border-radius:2px; background:inherit; transform:rotate(45deg) }
  @media (prefers-reduced-motion:no-preference) {
    [role=status] > span { animation:info-tip-in .14s ease-out }
    @keyframes info-tip-in { from { opacity:0; scale:.92 } }
  }
`;

export function InfoTip({ label, children }: { /** 단추의 이름. */ label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  /* 마우스로 누를 때는 이미 올려서 열려 있으므로 닫지 않으려고 무엇으로 눌렀는지 적어 둔다. */
  const pointer = useRef("");
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", escape); };
  }, [open]);
  /* 왼쪽으로 화면을 벗어나면 그만큼 오른쪽으로 옮긴다. */
  useLayoutEffect(() => {
    const tip = bubble.current;
    if (!tip) return;
    const out = Math.max(0, 16 - tip.parentElement!.getBoundingClientRect().left);
    tip.parentElement!.style.translate = `${out}px`;
    tip.style.setProperty("--nudge", `${out}px`);
  }, [open]);
  return (
    <Box ref={box}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") setOpen(false); }}>
      <button type="button" aria-label={label} aria-expanded={open}
        onPointerDown={(event) => { pointer.current = event.pointerType; }}
        onClick={(event) => setOpen(event.detail > 0 && pointer.current === "mouse" ? true : !open)}
        onBlur={() => setOpen(false)}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.3" /><path d="M8 7.6v3.4M8 5.1v.1" /></svg>
      </button>
      <span role="status">{open && <span ref={bubble}>{children}</span>}</span>
    </Box>
  );
}
