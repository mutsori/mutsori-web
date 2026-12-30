"use client";
import { useId, type ReactNode } from "react";
import styled from "styled-components";
import { BAND_NAMES, BANDS, hue, hueColor, type Band } from "@/entities/leaning";
import { ButtonLink, Narrow, Stack, Sub } from "@/shared/ui";
import { Listener } from "./listener";
import { rememberFriend } from "./sharing";

const Sheet = styled.div`
  display:flex; align-items:center; justify-content:space-evenly; gap:var(--space-2);
  text-align:center; border-radius:22px; padding:var(--space-6) var(--space-4);
  background:linear-gradient(155deg, var(--soft), light-dark(#dceaff,#233551));
  svg { width:44%; height:auto; flex:none }
  @media (max-width:640px) {
    flex-direction:column;
    svg { width:min(80%, 248px) }
  }
  &[data-pair] {
    flex-direction:column; padding-inline:var(--space-2);
    svg { width:min(100%,260px) }
    strong { font-size:clamp(1.5rem,7vw,var(--text-score)) }
  }
  @media (prefers-reduced-motion:no-preference) {
    svg { animation:listen .42s ease-out }
    @keyframes listen { from { opacity:0; transform:scale(.94) } }
  }
`;
const Name = styled.strong`
  display:block; font-size:var(--text-score); letter-spacing:-.035em; line-height:1.25;
  ${hueColor}
`;
const Meter = styled.div`
  display:flex; align-items:center; justify-content:center; gap:4px; margin-top:var(--space-2);
  font-size:var(--text-sm); font-weight:500; color:var(--sub);
  i { width:clamp(8px,3vw,28px); height:4px; background:var(--field); border-radius:var(--radius-pill) }
  i[data-mark] { height:10px; background:currentColor; color:var(--ink); ${hueColor} }
`;
const Pair = styled.div`
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-2);
`;

export function Cover({ children, band, pair }: { children: ReactNode; band?: Band; pair?: boolean }) {
  const id = useId();
  return <Sheet data-pair={pair || undefined}>
    <Listener id={id} band={band} />
    <div>{children}
      {band && <>
        <Name data-hue={hue(band)}>{BAND_NAMES[band]}</Name>
        <Meter aria-hidden>좌{BANDS.map(b => <i key={b} data-mark={b === band || undefined} data-hue={hue(b)} />)}우</Meter>
      </>}
    </div>
  </Sheet>;
}

export function Compared({ own, friend }: { own: Band; friend: Band }) {
  return <Pair>
    <Cover pair band={own}>나</Cover>
    <Cover pair band={friend}>친구</Cover>
  </Pair>;
}

export function SharedResult({ band }: { band: Band }) {
  return <Narrow data-survey>
    <Stack>
      <Cover band={band}><h1 style={{ fontSize: "var(--text-lg)" }}>친구의 정치 성향</h1></Cover>
      <div style={{ textAlign: "center" }}>
        <h2>우리 둘은 같은 쪽일까요?</h2>
        <Sub>30문항 · 약 5분 · 로그인 없이 비교해요.</Sub>
      </div>
      <ButtonLink data-wide data-variant="solid" href="/leaning" onClick={() => rememberFriend(band)}>나도 해 보기</ButtonLink>
    </Stack>
  </Narrow>;
}
