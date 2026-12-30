"use client";
import { useEffect, useState } from "react";
import styled from "styled-components";
import { waitText } from "@/shared/lib/wait";

const Spoken = styled.span`
  position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap;
`;
const Shown = styled.span`font-variant-numeric:tabular-nums`;

function Counting({ text, seconds }: { text: string; seconds: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    // 화면이 뒤로 가 있던 동안에도 맞게, 횟수가 아니라 끝나는 시각으로 센다.
    const end = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(next);
      if (!next) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [seconds]);
  if (!left) return <>{waitText(text, 0)}</>;
  // 화면 낭독기에는 처음과 끝에만 읽어 준다.
  return <><Spoken>{text}</Spoken><Shown aria-hidden>{waitText(text, left)}</Shown></>;
}

/** 오류 문장에 "N초 뒤"가 있으면 남은 초를 세고, 없으면 그대로 보여 준다. */
export function WaitText({ children }: { children: string }) {
  const seconds = Number(children.match(/(\d+)초 뒤/)?.[1] ?? 0);
  return seconds ? <Counting key={children} text={children} seconds={seconds} /> : <>{children}</>;
}
