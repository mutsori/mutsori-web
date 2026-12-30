"use client";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styled from "styled-components";
import type { TrendPoint } from "@/entities/issue";
import { LineChart, Segments, type LineChartSeries } from "@/shared/ui";
import { PreviewTag, Title, TrendPreview } from "./preview";

const SERIES: LineChartSeries[] = [
  { label: "찬성", color: "var(--yes)", shaded: true },
  { label: "반대", color: "var(--no)", shaded: true },
  { label: "잘 모르겠음", color: "var(--unsure)", dashed: true },
];

const Heading = styled.div`
  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:var(--space-2);
`;
const Tabs = styled(Segments)`
  margin:0; border:0; border-radius:0; gap:var(--space-3);
  button {
    display:flex; align-items:center; justify-content:center; gap:6px; color:var(--sub);
    padding:0 var(--space-1); min-height:var(--tap); font-size:var(--text-base);
  }
  [aria-selected=true] { color:var(--ink); font-weight:700; box-shadow:inset 0 -2px var(--ink) }
  button:focus-visible { outline-offset:-3px }
`;
const Panels = styled.div`
  [role=tabpanel] { display:flow-root; padding-top:var(--space-2) }
  [hidden] { display:none }
`;

/** points가 없으면(홈) 탭을 두지 않는다. preview는 아직 그릴 비율이 없다는 뜻이고, trendPreview는 받은 결과에 비율이 없다는 뜻이다. */
export function OverallOpinion({ points, preview, trendPreview = preview, children }: { points?: TrendPoint[]; preview: boolean; trendPreview?: boolean; children: ReactNode }) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const panels = useRef<HTMLDivElement>(null);
  const previousHeight = useRef(0);
  function select(index: number) {
    if (index === selected) return;
    previousHeight.current = panels.current?.getBoundingClientRect().height ?? 0;
    setSelected(index);
  }
  useLayoutEffect(() => {
    const box = panels.current;
    if (!box || !previousHeight.current || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const animation = box.animate([
      { height: `${previousHeight.current}px`, overflow: "clip" },
      { height: `${box.offsetHeight}px`, overflow: "clip" },
    ], { duration: 240, easing: "ease-out" });
    return () => animation.cancel();
  }, [selected]);

  const title = <Title><h2 id={id}>전체 의견</h2>{preview && <PreviewTag />}</Title>;
  if (!points) return <section>{title}{children}</section>;
  return (
    <section>
      <Heading>
        {title}
        <Tabs role="tablist" aria-labelledby={id}>
          {["현재", "추이"].map((label, index) => (
            <button key={label} type="button" role="tab" id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`}
              aria-selected={index === selected} tabIndex={index === selected ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={event => {
                const keys: Record<string, number> = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 };
                if (!Object.hasOwn(keys, event.key)) return;
                event.preventDefault();
                const next = keys[event.key];
                document.getElementById(`${id}-tab-${next}`)?.focus();
                select(next);
              }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={index ? "M1.5 12 6 7l3 2 5.5-6" : "M3 13V8m5 5V3m5 10V6"} />
              </svg>
              {label}
            </button>
          ))}
        </Tabs>
      </Heading>
      <Panels ref={panels}>
        <div role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} hidden={selected !== 0} tabIndex={0}>
          {children}
        </div>
        <div role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} hidden={selected !== 1} tabIndex={0}>
          {selected === 1 && (trendPreview ? <TrendPreview /> : <Trend points={points} />)}
        </div>
      </Panels>
    </section>
  );
}

function Trend({ points }: { points: TrendPoint[] }) {
  if (points.length < 2) return (
    <p>{points.length ? "하루치 기록이 있어요. 이틀치가 모이면 추이를 볼 수 있어요." : "100명이 참여하면 의견 비율을 날마다 기록해요. 이틀치가 모이면 추이를 볼 수 있어요."}</p>
  );
  return (
    <LineChart
      label="날짜별 의견 비율" series={SERIES}
      description="그날까지 모인 의견의 비율이에요. 하루에 한 번 기록해요."
      points={points.map(({ day, n, share }) => {
        const [year, month, date] = day.split("-").map(Number);
        return {
          at: Date.UTC(year, month - 1, date), label: `${year}년 ${month}월 ${date}일`, axisLabel: `${month}/${date}`,
          note: `${n.toLocaleString("ko-KR")}명 참여`, values: [share.yes, share.no, share.unsure],
        };
      })}
    />
  );
}
