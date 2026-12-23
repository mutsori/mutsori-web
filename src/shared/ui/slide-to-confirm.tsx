"use client";
import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";
import styled from "styled-components";
import { slideEnd } from "@/shared/lib/slide";
import { slideMotion, type Phase } from "./slide-motion";

const Box = styled.div`
  position:relative; width:100%; height:56px; isolation:isolate;
  font-size:min(var(--text-md), 21px); font-weight:500; line-height:1.12;
  color:var(--ink); user-select:none; -webkit-user-select:none;
  > div, > button, > span { position:absolute; inset:0; width:100%; height:100% }
  > div { overflow:clip; overflow-clip-margin:20px; pointer-events:none }
  > div > svg { display:block; overflow:visible }
  > span { display:flex; align-items:center; justify-content:center; text-align:center;
    padding:0 12px 0 58px; text-wrap:balance; pointer-events:none }
  [data-covered] { color:var(--slide-on,var(--surface)) }
  [data-sending], [data-sent] { padding:0 66px 0 0; justify-content:flex-end; gap:4px }
  [data-sent] > span { min-width:0 }
  [data-sent] > :last-child:not(:first-child) { flex:none; pointer-events:auto }
  [data-disc] { filter:drop-shadow(0 1px 2px rgb(0 0 0 / 18%)) }
  > button { touch-action:pan-y; border:0; padding:0; background:transparent; border-radius:28px; cursor:grab }
  > button[aria-busy=true]:focus-visible { outline:none }
  > button[aria-busy=true]:focus-visible::after { content:""; position:absolute; inset:0 0 0 auto; width:56px; border-radius:50%; outline:2px solid var(--ink); outline-offset:3px }
  > button:active { cursor:grabbing }
  > button[aria-busy=true] { cursor:default }
`;

type Props = {
  label: string;
  name: string;
  phase?: Phase;
  /** 기존 호출부 호환용 */
  busy?: boolean;
  pendingLabel?: string;
  doneLabel?: string;
  doneExtra?: ReactNode;
  animateDone?: boolean;
  onConfirm: () => void;
  onTap?: () => void;
};

export function SlideToConfirm({ label, name, busy, phase = busy ? "pending" : "idle",
  pendingLabel = "보내고 있어요", doneLabel = "보냈어요", doneExtra, animateDone = true, onConfirm, onTap }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const motion = useRef<ReturnType<typeof slideMotion> | null>(null);
  const initial = useRef(phase);
  const drag = useRef<{ id: number; from: number; travel: number; far: number } | null>(null);
  const locked = useRef(false);
  useLayoutEffect(() => {
    const controller = slideMotion(root.current!, initial.current);
    motion.current = controller;
    return () => controller.dispose();
  }, []);
  useLayoutEffect(() => {
    locked.current = phase !== "idle";
    drag.current = null;
    motion.current?.change(phase, phase !== "done" || animateDone);
  }, [phase]); // animateDone은 완료로 넘어가는 순간에만 읽는다.

  function confirm() {
    if (locked.current || phase !== "idle") return;
    locked.current = true;
    drag.current = null;
    motion.current?.move(0, false);
    motion.current?.change("pending");
    try { navigator.vibrate?.(10); } catch { /* 진동이 없어도 된다 */ }
    onConfirm();
  }
  function end(event: PointerEvent<HTMLButtonElement>, cancelled: boolean) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    const moved = event.clientX - d.from;
    const result = cancelled ? "back" : slideEnd(moved, Math.max(d.far, Math.abs(moved)), d.travel);
    if (result === "confirm") return confirm();
    motion.current?.move(0, false);
    if (result === "tap") onTap?.();
  }
  return (
    <Box ref={root}>
      <div aria-hidden="true"><svg width="100%" height="56">
        <g transform="translate(28 28)">
          <path data-track="" fill="var(--soft)" stroke="var(--line)" />
        </g>
        <path data-fill="" fill="var(--slide-color,var(--ink))" />
      </svg></div>
      <span data-label="" aria-hidden="true" style={{ opacity: initial.current === "idle" ? 1 : 0 }}>{label}</span>
      <span data-covered="" aria-hidden="true" style={{ opacity: 0 }}>{label}</span>
      <span data-sending="" aria-hidden="true" style={{ opacity: 0 }}>{pendingLabel}</span>
      <span data-sent="" aria-hidden={phase !== "done"} style={{ opacity: initial.current === "done" ? 1 : 0 }}>
        <span>{doneLabel}</span>{phase === "done" && doneExtra}
      </span>
      <div aria-hidden="true"><svg width="100%" height="56">
        <g transform="translate(28 28)">
          <g data-knob="" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <ellipse data-disc="" stroke="var(--field)" strokeWidth="1" />
            <polyline data-arrow="" />
            <path data-spin="" d="M-7 0 A7 7 0 0 1 7 0" style={{ opacity: 0 }} />
          </g>
        </g>
      </svg></div>
      {phase !== "done" && <button type="button" aria-label={name} aria-busy={phase === "pending"}
        onPointerDown={event => {
          if (locked.current || drag.current || !event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, from: event.clientX, travel: event.currentTarget.clientWidth - 56, far: 0 };
          motion.current?.move(0, true);
        }}
        onPointerMove={event => {
          const d = drag.current;
          if (!d || d.id !== event.pointerId) return;
          const moved = event.clientX - d.from;
          d.far = Math.max(d.far, Math.abs(moved));
          motion.current?.move(moved, true);
        }}
        onPointerUp={event => end(event, false)}
        onPointerCancel={event => end(event, true)}
        onLostPointerCapture={event => end(event, true)}
        onClick={event => { if (event.detail === 0) confirm(); }} />}
    </Box>
  );
}
