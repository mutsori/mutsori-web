"use client";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import type { Address } from "@/entities/district";
import { Button, ErrorText, Sub, TextButton } from "@/shared/ui";

type Postcode = new (options: Record<string, unknown> & { oncomplete: (address: Address) => void }) => {
  embed: (element: HTMLElement, options?: { autoClose?: boolean }) => void;
};
declare global { interface Window { kakao?: { Postcode?: Postcode } } }

/** 카카오 우편번호 서비스. 키가 없고 무료다. 하단 로고는 가리지 않는다. https://postcode.map.kakao.com/guide */
const SCRIPT = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
let loading: Promise<Postcode> | undefined;
/** 주소를 찾으려고 할 때 한 번만 받는다. 실패하면 다음에 다시 받는다. */
function load() {
  return loading ??= new Promise<Postcode>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => { loading = undefined; script.remove(); reject(new Error("주소 검색을 받지 못함")); };
    script.src = SCRIPT;
    script.onload = () => window.kakao?.Postcode ? resolve(window.kakao.Postcode) : fail();
    script.onerror = fail;
    document.head.append(script);
  });
}

/** 카카오는 #rrggbb만 받는다. 지금 화면 모드의 토큰 색을 그 모양으로 바꾼다. */
function theme(element: HTMLElement) {
  const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  const probe = element.appendChild(document.createElement("i"));
  const hex = (token: string) => {
    probe.style.color = `var(--${token})`;
    context.fillStyle = getComputedStyle(probe).color;
    context.fillRect(0, 0, 1, 1);
    return "#" + [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(n => n.toString(16).padStart(2, "0")).join("");
  };
  const [surface, soft, ink, line] = ["surface", "soft", "ink", "line"].map(hex);
  probe.remove();
  return {
    bgColor: soft, searchBgColor: surface, contentBgColor: surface, pageBgColor: soft, outlineColor: line,
    textColor: ink, queryTextColor: ink, postcodeTextColor: ink, emphTextColor: ink,
  };
}

const Field = styled.div`
  display:grid; gap:var(--space-2); font-size:var(--text-sm); font-weight:500;
  button {
    display:flex; align-items:center; gap:var(--space-2); width:100%; min-height:var(--control); padding:var(--space-2) var(--space-3);
    border:1px solid var(--field); border-radius:14px; background:var(--surface); color:var(--ink);
    font-size:var(--text-base); font-weight:400; text-align:left; overflow-wrap:anywhere;
  }
  [data-empty] { color:var(--sub) }
  svg { flex:none; color:var(--sub) }
  @media (hover:hover) { button:hover { border-color:var(--ink) } }
`;
const Dialog = styled.dialog`
  width:min(500px, 100vw - 32px); height:min(620px, 100dvh - 64px); max-width:none; max-height:none; margin:auto; padding:0; overflow:hidden;
  border:1px solid var(--line); border-radius:20px; background:var(--surface); color:inherit;
  &[open] { display:grid; grid-template-rows:auto minmax(0,1fr) }
  &::backdrop { background:var(--scrim); opacity:.7 }
  header { display:flex; align-items:center; justify-content:space-between; padding:var(--space-1) var(--space-2) var(--space-1) var(--space-4) }
  h2 { margin:0; font-size:var(--text-base) }
  header button { min-width:var(--tap); min-height:var(--tap); padding:0 var(--space-2) }
  [data-body] { position:relative; min-height:0 }
  [data-frame] { position:absolute; inset:0; color-scheme:light }
  [data-note] { padding:var(--space-4); display:grid; gap:var(--space-3); justify-items:start }
  @media (max-width:559px) {
    width:100vw; height:100dvh; margin:0; border:0; border-radius:0;
    padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
  }
`;

type Props = {
  value?: Address;
  onChoose: (address: Address) => void;
  /** 주소 검색이 열리지 않을 때 가는 길. */
  onTown: () => void;
};

/** 카카오 주소 검색을 화면 안의 창으로 연다. 고른 주소는 위로만 넘기고 어디에도 보내거나 저장하지 않는다. */
export function AddressSearch({ value, onChoose, onTown }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"closed" | "loading" | "ready" | "failed">("closed");
  const latest = useRef(onChoose);
  useEffect(() => { latest.current = onChoose; });

  async function open() {
    dialog.current?.showModal();
    setState("loading");
    try {
      const Postcode = await load();
      const box = frame.current;
      // 받는 사이에 닫았으면 열지 않는다.
      if (!box || !dialog.current?.open) return;
      box.replaceChildren();
      new Postcode({
        width: "100%", height: "100%", theme: theme(box),
        oncomplete: address => { latest.current(address); dialog.current?.close(); },
      }).embed(box, { autoClose: false });
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  const label = value && (value.roadAddress || value.jibunAddress) + (value.buildingName ? ` (${value.buildingName})` : "");
  return <>
    <Field>
      <span id={id + "-label"}>사는 곳</span>
      <button type="button" aria-haspopup="dialog" aria-labelledby={`${id}-label ${id}-value`} onClick={open}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
        <span id={id + "-value"} data-empty={label ? undefined : ""}>{label || "주소 찾기"}</span>
      </button>
    </Field>
    <Dialog ref={dialog} aria-labelledby={id + "-title"} onClose={() => { frame.current?.replaceChildren(); setState("closed"); }}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <header>
        <h2 id={id + "-title"}>주소 찾기</h2>
        <TextButton type="button" onClick={() => dialog.current?.close()}>닫기</TextButton>
      </header>
      <div data-body="">
        {state === "loading" && <div data-note=""><Sub role="status">주소 검색을 불러오고 있어요.</Sub></div>}
        {state === "failed" && <div data-note="">
          <ErrorText role="alert">주소 검색을 열지 못했어요. 동네 이름으로도 찾을 수 있어요.</ErrorText>
          <Button type="button" onClick={() => { dialog.current?.close(); onTown(); }}>동네 이름으로 찾기</Button>
        </div>}
        <div ref={frame} data-frame="" hidden={state === "failed"} />
      </div>
    </Dialog>
  </>;
}
