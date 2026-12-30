"use client";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import styled from "styled-components";
import { IconButton } from "./controls";

const Panel = styled.dialog`
  --away:translateY(6px) scale(.97);
  width:min(400px, 100% - 32px); max-width:none; max-height:calc(100dvh - 32px);
  margin:auto; padding:0; overflow:auto; overscroll-behavior:contain;
  background:var(--surface); color:var(--ink); border:1px solid var(--line); border-radius:24px;
  &:focus { outline:none }
  &::backdrop { background:var(--scrim); opacity:.86 }
  section { padding:var(--space-5); position:relative }
  h2 { padding-right:var(--tap); text-wrap:balance; margin-bottom:var(--space-2) }
  section > button:first-child { position:absolute; top:8px; right:8px; border-radius:var(--radius-pill); outline-offset:-4px; font-size:var(--text-2xl) }
  @media (max-width:559px) {
    --away:translateY(100%);
    width:100%; margin:auto 0 0; border-radius:24px 24px 0 0;
    section { padding:var(--space-5) var(--space-4) calc(var(--space-5) + env(safe-area-inset-bottom)) }
  }
  @media (prefers-reduced-motion:no-preference) {
    transition:opacity .18s, transform .2s ease-out, display .2s allow-discrete, overlay .2s allow-discrete;
    &::backdrop { transition:opacity .18s, display .2s allow-discrete, overlay .2s allow-discrete }
    &:not([open]) { opacity:0; transform:var(--away) }
    &:not([open])::backdrop { opacity:0 }
    @starting-style {
      &[open] { opacity:0; transform:var(--away) }
      &[open]::backdrop { opacity:0 }
    }
  }
`;

export function Modal({ open, title, onDismiss, children }: {
  open: boolean; title: string; onDismiss: () => void; children: ReactNode;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    const root = document.documentElement;
    const { overflow, scrollbarGutter } = root.style;
    if (root.clientWidth < window.innerWidth) root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";
    dialog.showModal();
    // 첫 단추(닫기)에 초점 테두리가 생기지 않게 창 자체에 초점을 둔다.
    dialog.focus({ preventScroll: true });
    return () => {
      dialog.close();
      root.style.overflow = overflow;
      root.style.scrollbarGutter = scrollbarGutter;
    };
  }, [open]);
  return <Panel ref={ref} tabIndex={-1} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); onDismiss(); }}
    onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
    <section>
      <IconButton type="button" aria-label="닫기" onClick={onDismiss}>×</IconButton>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  </Panel>;
}
