import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styled, { css } from "styled-components";

/**
 * 누르는 부품. 서버 컴포넌트와 클라이언트 컴포넌트가 함께 쓰므로 "use client"를 붙이지 않는다.
 * 모양을 조금 바꿔야 하면 styled(Button)으로 잇지 말고 아래 buttonStyle 같은 조각을 넣는다.
 * 서버 컴포넌트에서 styled()로 이으면 원래 규칙이 :where()로 낮아져 초기화 규칙에 진다.
 *
 * 카카오 로그인처럼 규정으로 색과 모서리가 정해진 단추도 같은 방법으로 만든다.
 * buttonStyle 뒤에 고정 값을 적으면 뒤에 적은 값이 이기고, 토큰을 쓰지 않으니 다크 모드에서도 바뀌지 않는다.
 *   const KakaoLink = styled.a`${buttonStyle} border-color:transparent; border-radius:12px; background:#fee500; color:rgb(0 0 0 / 85%);`;
 */
export const buttonStyle = css`
  display:inline-flex; align-items:center; justify-content:center; gap:var(--space-2);
  min-height:var(--control); padding:0 var(--space-5);
  border:1px solid var(--ink); border-radius:var(--radius-control); background:var(--surface);
  font-size:var(--text-base); font-weight:500; text-decoration:none;
  &[data-variant=solid], &[aria-expanded=true], &[aria-pressed=true] { background:var(--selected); color:var(--on-selected) }
  &[data-wide] { width:100% }
`;

/** 기본은 테두리만 있는 버튼. data-variant="solid"는 화면에서 가장 중요한 한 가지에 쓴다. */
export const Button = styled.button`
  ${buttonStyle}
  &:active:not(:disabled) { box-shadow:inset 0 0 0 1px currentColor }
  @media (hover:hover) {
    &:hover:not(:disabled) { text-decoration:underline; text-underline-offset:3px }
  }
`;

/** 다른 화면으로 가는 버튼 모양 링크. API 주소처럼 새로 불러와야 하는 곳은 as="a"로 쓴다. */
export const ButtonLink = styled(Link)`${buttonStyle}`;

export const textLinkStyle = css`
  display:inline-flex; align-items:center; justify-content:center; min-width:var(--tap); min-height:var(--tap); padding:0; border:0; background:none;
  text-decoration:underline; font-size:var(--text-md);
`;
export const TextLink = styled(Link)`${textLinkStyle}`;
export const TextButton = styled.button`${textLinkStyle}`;

/** 고른 것을 색에만 기대지 않고 알리는 표시. 크기는 쓰는 곳에서 정하고, 정하지 않으면 글자 크기를 따른다. */
export function CheckIcon() {
  return <svg width="1em" height="1em" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 10.5 4 4 8-9" pathLength="1" /></svg>;
}

/** 글자 없이 아이콘만 있는 버튼. aria-label을 꼭 붙인다. */
export const IconButton = styled.button`
  display:flex; align-items:center; justify-content:center; width:var(--control); height:var(--control); border:0; background:none;
`;

const inputStyle = css`
  display:block; width:100%; min-height:var(--control); margin-top:var(--space-1); padding:10px var(--space-3);
  border:1px solid var(--field); border-radius:var(--radius-control); background:var(--surface);
  font-size:var(--text-base);
  &[aria-invalid=true] { border-color:var(--error) }
`;
export const Input = styled.input`${inputStyle}`;
export const TextArea = styled.textarea`${inputStyle}`;

/** 이름표와 입력을 묶는다. 이름표 안에 Input이나 TextArea를 넣는다. */
export const Field = styled.label`
  display:block; min-width:0; font-size:var(--text-sm);
`;

const CheckLabel = styled.label`
  display:flex; align-items:center; gap:var(--space-3); min-height:var(--tap); padding:6px 0; font-size:var(--text-base);
  input { width:22px; height:22px; flex:none; accent-color:var(--ink) }
`;
export function Checkbox({ children, ...input }: Omit<ComponentProps<"input">, "type"> & { children: ReactNode }) {
  return <CheckLabel><input type="checkbox" {...input} /><span>{children}</span></CheckLabel>;
}

/**
 * 상태를 알리는 꼬리표. 누르는 것이 아니다. 모양은 outline(기본), subtle, solid이고 data-tone="warn"은 경고와 조치에 쓴다.
 */
export const Tag = styled.span`
  --c:var(--ink);
  display:inline-flex; align-items:center; padding:var(--space-1) var(--space-3); border:1px solid var(--c); border-radius:var(--radius-pill);
  color:var(--c); font-size:var(--text-sm); font-weight:500;
  &[data-tone=warn] { --c:var(--error) }
  &[data-variant=subtle] { border-color:transparent; background:color-mix(in srgb, var(--c) 12%, var(--surface)) }
  &[data-variant=solid] { background:var(--c); color:var(--surface) }
`;

export const ErrorText = styled.p`
  color:var(--error); font-size:var(--text-md);
`;

export const Drawer = styled.dialog`
  position:fixed; inset:0 0 0 auto; width:84%; max-width:340px;
  height:100dvh; max-height:none; margin:0;
  padding:max(env(safe-area-inset-top), var(--drawer-top, 6px)) calc(var(--space-2) + env(safe-area-inset-right))
    calc(var(--space-5) + env(safe-area-inset-bottom)) var(--space-2);
  border:0; background:var(--soft); color:inherit; overflow-y:auto; overscroll-behavior:contain;
  &::backdrop { background:var(--scrim); opacity:.7 }
  @media (prefers-reduced-motion:no-preference) {
    @supports (transition-behavior:allow-discrete) {
      &, &::backdrop {
        transition:transform .3s var(--menu-ease), opacity .3s ease,
          display .3s allow-discrete, overlay .3s allow-discrete;
      }
      &:not([open]) { transform:translateX(100%) }
      &:not([open])::backdrop { opacity:0 }
      @starting-style {
        &[open] { transform:translateX(100%) }
        &[open]::backdrop { opacity:0 }
      }
    }
  }
`;

export const Disclosure = styled.details`
  & > summary { cursor:pointer; padding:14px 0 }
  &[open] > summary > * { font-weight:700 }
`;

/** 두 개에서 다섯 개 사이의 짧은 선택지를 바로 바꿀 때 쓴다. 안의 버튼에 aria-pressed를 준다. */
export const Segments = styled.div`
  display:grid; grid-auto-flow:column; grid-auto-columns:1fr;
  margin-top:var(--space-1); border:1px solid var(--ink); border-radius:var(--radius-control); overflow:hidden;
  button { min-height:46px; border:0; background:var(--surface); font-size:var(--text-md); font-weight:500 }
  button:focus-visible { outline-offset:-5px; outline-color:currentColor }
  [aria-pressed=true] { background:var(--selected); color:var(--on-selected); font-weight:700 }
`;
