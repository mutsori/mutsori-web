"use client";
import { useState, type Ref } from "react";
import styled from "styled-components";
import { ANSWERS, FIELDS, type Answer } from "@/entities/leaning";
import type { Survey } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { CheckIcon, Modal, Sub, TextButton } from "@/shared/ui";
import { glossary } from "./review";

const Bar = styled.div`
  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; min-height:var(--tap);
  button { text-decoration:none; font-size:var(--text-sm); gap:var(--space-1) }
  button:hover { text-decoration:underline }
  span { font-variant-numeric:tabular-nums; color:var(--sub) }
  strong { color:var(--ink) }
`;
const Track = styled.div`
  display:flex; gap:4px; margin:var(--space-1) 0 var(--space-4);
  i { flex:1; height:6px; background:var(--line); border-radius:var(--radius-pill); overflow:hidden }
  b { display:block; height:100%; background:var(--ink) }
  @media (prefers-reduced-motion:no-preference) { b { transition:width .25s ease-out } }
`;
/* lh와 실제 여러 줄의 소수점 반올림 차이까지 흡수한다. */
const Prompt = styled.h1`
  font-size:clamp(1.25rem, 6vw, var(--text-survey)); min-height:calc(3lh + 1px); margin:var(--space-1) 0 var(--space-5);
  outline:none; text-wrap:pretty;
  @media (min-width:42rem) { min-height:calc(2lh + 1px) }
  @media (max-width:359px) { min-height:calc(4lh + 1px) }
  @media (prefers-reduced-motion:no-preference) {
    animation:ask .2s ease-out;
    @keyframes ask { from { opacity:0; transform:translateY(5px) } }
  }
`;
const Options = styled.div`
  display:grid; gap:var(--space-2); margin-bottom:var(--space-2);
  button {
    display:flex; align-items:center; justify-content:space-between; gap:var(--space-3);
    min-height:clamp(var(--control),6.7dvh,58px); padding:var(--space-2) var(--space-5);
    border:1px solid var(--field); border-radius:var(--radius-panel); background:var(--surface);
    font-size:var(--text-answer); text-align:left; font-weight:500;
  }
  button:last-child { background:var(--soft) }
  @media (hover:hover) { button:hover { background:var(--active) } }
  span { display:grid; place-items:center; border:1px solid var(--field); border-radius:50%; width:22px; height:22px; flex:none }
  svg { visibility:hidden }
  button[aria-pressed=true] { background:var(--selected); border-color:var(--selected); color:var(--on-selected) }
  button[aria-pressed=true] span { background:var(--on-selected); border-color:transparent; color:var(--selected) }
  button[aria-pressed=true] svg { visibility:visible }
  @media (prefers-reduced-motion:no-preference) {
    [aria-pressed=true] svg { animation:check .16s ease-out }
    @keyframes check { from { transform:scale(.45) } }
  }
`;

export function QuestionStep({ heading, question, index, count, answer, review, previous, finish, pause, choose }: {
  heading: Ref<HTMLHeadingElement>; question: Survey["questions"][number]; index: number; count: number;
  answer: Answer | undefined; review: boolean; previous: () => void; finish: () => void; pause: () => void;
  choose: (value: Answer, time: number, detail: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const term = glossary(question.text);
  const field = TOPICS[question.field];
  const segments = review ? 1 : FIELDS.length;
  return <div style={{ maxWidth: "var(--page-narrow)" }}>
    <Bar>
      <TextButton type="button" onClick={previous}>← 이전으로</TextButton>
      <span>{review && "다시 보기 "}<strong>{index + 1}</strong> / {count}</span>
    </Bar>
    <Track role="progressbar" aria-label="현재 문항" aria-valuemin={1} aria-valuenow={index + 1} aria-valuemax={count}>
      {Array.from({ length: segments }, (_, i) => <i key={i}><b style={{ width: Math.min(100, Math.max(0, ((index + 1) * segments / count - i) * 100)) + "%" }} /></i>)}
    </Track>
    <Bar>
      <b>{field}</b>
      {term && <TextButton type="button" aria-haspopup="dialog" onClick={() => { pause(); setOpen(true); }}>낱말 풀이 ⓘ</TextButton>}
    </Bar>
    <Prompt key={question.pos} ref={heading} tabIndex={-1} aria-label={`${index + 1}번, ${field}. ${question.text}`}>{question.text}</Prompt>
    <Options key={question.pos + "-answers"}>
      {ANSWERS.map(({ label, value }) => <button key={label} type="button" aria-pressed={answer === value}
        onClick={event => choose(value, event.timeStamp, event.detail)}>{label}<span aria-hidden><CheckIcon /></span></button>)}
    </Options>
    <Sub>‘잘 모르겠음’은 결과에서 빼요.</Sub>
    {review && <TextButton type="button" onClick={finish}>결과로 돌아가기</TextButton>}
    {term && <Modal open={open} onDismiss={() => setOpen(false)} title={term[0]}><p>{term[1]}</p></Modal>}
  </div>;
}
