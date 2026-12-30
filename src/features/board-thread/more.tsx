"use client";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import { IconButton } from "@/shared/ui";

const Wrap = styled.div`
  position:relative; flex:none;
  & > button { width:var(--tap); height:var(--tap); border-radius:var(--radius-control) }
  [role=menu] {
    position:absolute; right:0; top:100%; z-index:2; min-width:10rem; padding:4px;
    border:1px solid var(--field); border-radius:var(--radius-control); background:var(--surface); box-shadow:var(--shadow-floating);
  }
  [role=menuitem] {
    display:flex; align-items:center; width:100%; min-height:var(--tap); padding:0 var(--space-3); border:0; border-radius:6px;
    background:none; font-size:var(--text-base); text-align:left; white-space:nowrap;
    &:focus-visible { outline-offset:-3px }
    @media (hover:hover) { &:hover:not(:disabled) { background:var(--hover) } }
  }
`;
export type MoreItem = { label: string; run?: () => void };

/** 글이나 댓글에 딸린 작은 메뉴. 방향키로 옮기고 Esc나 바깥을 누르면 닫는다. run이 없는 줄은 누를 수 없는 안내다. */
export function More({ label, items }: { label: string; items: MoreItem[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLButtonElement>("[role=menuitem]:not(:disabled)")?.focus();
    const outside = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const close = () => { setOpen(false); button.current?.focus(); };
  return (
    <Wrap ref={wrap}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") { event.preventDefault(); return close(); }
        const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const rows = [...wrap.current!.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)")];
        rows[(rows.indexOf(document.activeElement as HTMLButtonElement) + step + rows.length) % rows.length]?.focus();
      }}>
      <IconButton ref={button} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.6" /><circle cx="10" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /></svg>
      </IconButton>
      {open && (
        <div role="menu" id={id} aria-label={label}>
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" disabled={!item.run} onClick={() => { close(); item.run?.(); }}>{item.label}</button>
          ))}
        </div>
      )}
    </Wrap>
  );
}
