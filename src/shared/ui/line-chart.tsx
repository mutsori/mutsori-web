"use client";
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import styled, { css, keyframes } from "styled-components";
import { Disclosure, Segments } from "./controls";

/** at은 날짜순으로 정렬된 각 날의 UTC 자정(밀리초). */
export type LineChartPoint = { at: number; label: string; axisLabel: string; note?: string; values: number[] };
export type LineChartSeries = { label: string; color: string; dashed?: boolean; shaded?: boolean };

const Card = styled.section`
  container-type:inline-size; border:1px solid var(--divider); border-radius:calc(var(--radius-panel) * 2);
  padding:var(--space-5) var(--space-5) 0; background:var(--surface); font-variant-numeric:tabular-nums;
  @container (max-width:24rem) { padding:var(--space-4) var(--space-4) 0 }
  @container (max-width:19rem) { padding:var(--space-3) var(--space-3) 0 }
  header { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-2) }
  header b { display:block; font-size:var(--text-md); font-weight:500 }
  header small { display:block; color:var(--sub); font-size:var(--text-xs); margin-top:2px }
  summary { display:flex; align-items:center; gap:6px; font-size:var(--text-xs); color:var(--sub); min-height:var(--tap) }
  summary::-webkit-details-marker { display:none }
  summary svg:last-child { margin-left:auto }
  details[open] summary svg:last-child { transform:rotate(180deg) }
  details { margin-top:var(--space-3); border-top:1px solid var(--divider) }
  @container (max-width:19rem) { header b { font-size:var(--text-sm) } }
`;
const Ranges = styled(Segments)`
  margin:0; padding:0 var(--space-1); border:0; background:var(--soft); border-radius:var(--radius-panel);
  button {
    position:relative; isolation:isolate; background:var(--soft); color:var(--sub); font-size:var(--text-sm);
    min-height:var(--tap); min-width:var(--tap); padding:0 var(--space-3);
  }
  [aria-pressed=true] { background:var(--soft); color:var(--ink); font-weight:700 }
  [aria-pressed=true]::before {
    content:""; position:absolute; inset:var(--space-1) 0; background:var(--surface); border-radius:var(--radius-control); z-index:-1;
  }
  @container (max-width:19rem) { button { padding:0 var(--space-2) } &:has(button:nth-child(3)) { width:100% } }
`;
const Readout = styled.div`
  display:flex; flex-wrap:wrap; gap:var(--space-2) var(--space-10);
  margin:var(--space-5) 0 var(--space-8); color:var(--sub); font-size:var(--text-sm);
  b { display:block; min-width:2em; color:var(--ink); font-size:var(--text-title); line-height:1.25; font-weight:500; margin-bottom:var(--space-2) }
  b span { font-size:var(--text-lg) }
  @media (any-pointer:coarse) { margin-bottom:var(--control) }
  @container (max-width:25rem) { margin-bottom:var(--control); column-gap:var(--space-8) }
  @container (max-width:19rem) {
    font-size:var(--text-xs); column-gap:var(--space-3);
    b { font-size:var(--text-2xl) }
    b span { font-size:var(--text-base) }
  }
`;
const Key = styled.span`
  display:inline-flex; align-items:center; gap:6px; white-space:nowrap;
  svg { flex:none }
`;
const reveal = keyframes`
  from { clip-path:inset(0 100% 0 0) }
  to { clip-path:inset(0) }
`;
const Plot = styled.div`
  position:relative; height:208px; margin-right:2.75rem; touch-action:pan-y pinch-zoom; cursor:crosshair; user-select:none;
  @container (max-width:19rem) { height:max(168px,9rem); margin-right:3rem }
  & > svg { position:absolute; inset:0; width:100%; height:100%; overflow:hidden }
  g { transform-origin:100% 100% }
  @media (prefers-reduced-motion:no-preference) {
    & > svg { animation:${reveal} 520ms cubic-bezier(.4,0,.2,1) }
    g { transition:transform 380ms cubic-bezier(.22,1,.36,1) }
    &[data-active] > svg { animation-duration:0s }
    &[data-active] g { transition:none }
  }
  [data-tick] { position:absolute; width:100%; height:1px; background:var(--divider) }
  [data-tick] span { position:absolute; left:100%; padding-left:var(--space-2); transform:translateY(-50%); white-space:nowrap; color:var(--sub); font-size:var(--text-xs) }
  [data-cross] { position:absolute; top:0; bottom:0; width:1px; background:var(--field); pointer-events:none }
  i { position:absolute; width:8px; height:8px; margin:-4px; border-radius:50%; box-shadow:0 0 0 2px var(--surface); pointer-events:none }
`;
// 손가락과 그래프 사이에 여유를 두고, 양옆 공간이 좁을 때도 한 줄로 보여준다.
const above = css`
  top:0; left:clamp(6.5rem, var(--x), 100% + 2rem - 6.5rem); width:13rem; white-space:nowrap;
  display:flex; justify-content:space-between; align-items:center; gap:var(--space-1);
  padding:var(--space-1) var(--space-2); transform:translate(-50%,calc(-100% - var(--space-2)));
  > span, ${Key} span { display:none }
  > small { display:inline; font-size:inherit }
  div { gap:2px }
  div svg { width:10px }
`;
const Bubble = styled.div`
  position:absolute; pointer-events:none; width:10rem; padding:var(--space-2) var(--space-3);
  border-radius:var(--radius-panel); border:1px solid var(--divider); box-shadow:var(--shadow-floating);
  font-size:var(--text-xs); background:var(--surface); color:var(--sub); line-height:1.7;
  top:clamp(4rem,var(--y),100% - 4rem); left:var(--x); transform:translate(var(--offset),-50%);
  small { display:none }
  div { display:flex; align-items:center; justify-content:space-between }
  b { color:var(--ink) }
  &[data-above] { ${above} }
  @container (max-width:25rem) { ${above} }
  @container (max-width:14rem) { display:none }
`;
const Axis = styled.div`
  position:relative; height:1.5em; margin:var(--space-2) 2.75rem 0 0; color:var(--sub); font-size:var(--text-xs);
  span { position:absolute; transform:translateX(-50%); white-space:nowrap }
  span:first-child { transform:none }
  span:last-child { transform:translateX(-100%) }
  @container (max-width:13rem) {
    span:not(:first-child):not(:last-child) { display:none }
  }
  @container (max-width:9rem) { span:first-child { display:none } }
  @container (max-width:19rem) { margin-right:3rem; [data-minor] { display:none } }
`;
const Table = styled.div`
  max-height:280px; overflow:auto;
  table { width:100%; border-collapse:collapse; font-size:var(--text-sm); font-variant-numeric:tabular-nums }
  th, td { padding:var(--space-2) var(--space-1); border-bottom:1px solid var(--divider); text-align:right; font-weight:400 }
  th:first-child { text-align:left }
  thead th { color:var(--sub) }
  td { white-space:nowrap }
  @container (max-width:19rem) {
    table { font-size:var(--text-xs) }
    th, td { padding-inline:2px }
    tbody th { word-break:keep-all }
  }
  @container (max-width:14rem) {
    thead { position:absolute; clip-path:inset(50%); width:1px; height:1px; overflow:hidden }
    table, tbody, tr, tbody th { display:block }
    tbody th { font-weight:700; padding-top:var(--space-4) }
    td { display:flex; flex-wrap:wrap; justify-content:space-between; gap:var(--space-1) }
    td::before { content:attr(data-label); white-space:normal; color:var(--sub) }
  }
`;

// 같은 날짜들만 남거나 선을 이을 수 없는 기간은 제외한다.
export function periods(points: LineChartPoint[]) {
  const latest = points[points.length - 1].at;
  const options = [{ label: "전체", start: 0 }];
  for (const days of [30, 7]) {
    const start = points.findIndex(p => p.at >= latest - (days - 1) * 86400000);
    if (start > options[0].start && start < points.length - 1) options.unshift({ label: `${days}일`, start });
  }
  return options;
}

export function ticks(points: LineChartPoint[]) {
  const max = points.reduce((high, p) => Math.max(high, ...p.values), 0);
  const step = max > 80 ? 25 : max > 40 ? 20 : 10;
  return Array.from({ length: Math.max(3, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}

/** 이웃한 두 기울기의 조화평균으로 접선을 정한다. 꼭짓점은 평평하게, 제어점은 양 끝값 사이에 둔다. */
export function curve(points: LineChartPoint[], column: number) {
  const first = points[0].at, span = points[points.length - 1].at - first;
  const x = points.map(p => (p.at - first) / span * 100);
  const y = points.map(p => 100 - p.values[column]);
  const slopes = x.slice(1).map((end, i) => (y[i + 1] - y[i]) / (end - x[i]));
  const tangent = x.map((_, i) => {
    const a = slopes[i - 1], b = slopes[i];
    if (i === 0) return b;
    if (i === slopes.length) return a;
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  });
  let path = `M0 ${y[0]}`;
  for (let i = 1; i < x.length; i++) {
    const dx = (x[i] - x[i - 1]) / 3;
    path += `C${x[i - 1] + dx} ${y[i - 1] + dx * tangent[i - 1]} ${x[i] - dx} ${y[i] - dx * tangent[i]} ${x[i]} ${y[i]}`;
  }
  return path;
}

function Legend({ item }: { item: LineChartSeries }) {
  return <Key>
    <svg width="14" height="4" aria-hidden><path d="M0 2h14" stroke={item.color} strokeWidth="2.5" strokeDasharray={item.dashed ? "3 2" : undefined} /></svg>
    <span>{item.label}</span>
  </Key>;
}

type Selection = { index: number; touch?: boolean };

/** Arc UI Line chart의 배치와 조작을 참고했다. https://uiarc.dev/components/line-chart */
export function LineChart({ points, series, label, description }: {
  points: LineChartPoint[]; series: LineChartSeries[]; label: string; description: string;
}) {
  const [range, setRange] = useState("전체");
  const [active, setActive] = useState<Selection | null>(null);
  const paths = useMemo(() => points.length < 2 ? [] : series.map((_, j) => curve(points, j)), [points, series]);
  if (points.length < 2) return null;
  const options = periods(points);
  const start = options.find(option => option.label === range)?.start ?? 0;
  const visible = points.slice(start);
  const last = visible.length - 1;
  const from = visible[0].at, span = visible[last].at - from;
  const x = (p: LineChartPoint) => (p.at - from) / span * 100;
  const levels = ticks(visible), top = levels[levels.length - 1];
  const y = (value: number) => (1 - value / top) * 100;
  const current = Math.min(active?.index ?? last, last);
  const point = visible[current];
  const left = `${x(point)}%`;
  const nearest = (position: number) => visible.reduce((best, p, i) =>
    Math.abs(x(p) - position) < Math.abs(x(visible[best]) - position) ? i : best, 0);
  const dates = [visible[0]];
  for (const target of [25, 50, 75]) {
    const p = visible[nearest(target)];
    if (x(p) - x(dates[dates.length - 1]) >= 22 && x(p) <= 78) dates.push(p);
  }
  dates.push(visible[last]);

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const index = nearest((event.clientX - box.left) / box.width * 100);
    const touch = event.pointerType === "touch";
    if (active?.index !== index || active.touch !== touch) setActive({ index, touch });
  }
  function step(event: KeyboardEvent) {
    const page = Math.max(1, Math.round(visible.length / 6));
    const to: Record<string, number | null> = {
      ArrowLeft: current - 1, ArrowDown: current - 1, ArrowRight: current + 1, ArrowUp: current + 1,
      PageDown: current - page, PageUp: current + page, Home: 0, End: last, Escape: null,
    };
    if (!Object.hasOwn(to, event.key)) return;
    event.preventDefault();
    const next = to[event.key];
    setActive(next === null ? null : { index: Math.min(last, Math.max(0, next)) });
  }

  return (
    <Card>
      <header>
        <div aria-hidden><b>{point.label}</b>{point.note && <small>{point.note}</small>}</div>
        {options.length > 1 && <Ranges role="group" aria-label="조회 기간">
          {options.map(option => (
            <button key={option.label} type="button" aria-pressed={option.start === start}
              onClick={() => { setActive(null); setRange(option.label); }}>{option.label}</button>
          ))}
        </Ranges>}
      </header>
      <Readout aria-hidden>
        {series.map((s, j) => (
          <div key={s.label}><b>{point.values[j]}<span>%</span></b><Legend item={s} /></div>
        ))}
      </Readout>
      <Plot
        data-active={active ? true : undefined}
        role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={last} aria-valuenow={current}
        aria-valuetext={[point.label, point.note, ...series.map((s, j) => `${s.label} ${point.values[j]}%`)].filter(Boolean).join(", ")}
        onPointerDown={follow} onPointerMove={follow} onPointerLeave={e => { if (e.pointerType !== "touch") setActive(null); }}
        onPointerCancel={() => setActive(null)} onKeyDown={step} onBlur={() => setActive(null)}
      >
        {levels.map(tick => <div key={tick} data-tick aria-hidden style={{ top: `${y(tick)}%` }}><span>{tick}%</span></div>)}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
          {/* 오른쪽 끝 날짜와 0%를 고정한 채 같은 곡선을 확대한다. */}
          <g style={{ transform: `scale(${(visible[last].at - points[0].at) / span},${100 / top})` }}>
            {series.map((s, j) => s.shaded && (
              <path key={s.label} d={`${paths[j]}V100H0Z`} fill={s.color} fillOpacity=".055" />
            ))}
            {series.map((s, j) => (
              <path key={s.label} d={paths[j]} stroke={s.color} strokeWidth="2" strokeLinecap="round"
                strokeDasharray={s.dashed ? "3 5" : undefined} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        </svg>
        {active && <>
          <span data-cross style={{ left }} />
          {series.map((s, j) => <i key={s.label} style={{ left, top: `${y(point.values[j])}%`, background: s.color }} />)}
          <Bubble aria-hidden data-above={active.touch || undefined} style={{
            "--x": left,
            "--y": `${y((Math.max(...point.values) + Math.min(...point.values)) / 2)}%`,
            "--offset": x(point) > 50 ? "calc(-100% - 12px)" : "12px",
          } as React.CSSProperties}>
            <span>{point.label}</span><small>{point.axisLabel}</small>
            {series.map((s, j) => <div key={s.label}><Legend item={s} /><b>{point.values[j]}%</b></div>)}
          </Bubble>
        </>}
      </Plot>
      <Axis aria-hidden>{dates.map((p, i) => (
        <span key={p.at} data-minor={i > 0 && i < dates.length - 1 && Math.abs(x(p) - 50) > 14 || undefined} style={{ left: `${x(p)}%` }}>{p.axisLabel}</span>
      ))}</Axis>
      <Disclosure>
        <summary>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden>
            <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" /><path d="M2 6h12M2 10h12M6 6v7" />
          </svg>
          표로 보기
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="m3 6 5 5 5-5" /></svg>
        </summary>
        <p>{description}</p>
        <Table tabIndex={0} role="region" aria-label={`${label} 표`}>
          <table>
            <thead><tr><th scope="col">날짜</th>{series.map(s => <th key={s.label} scope="col">{s.label}</th>)}</tr></thead>
            <tbody>{visible.toReversed().map(p => <tr key={p.at}><th scope="row">{p.label}</th>{p.values.map((v, j) => <td key={j} data-label={series[j].label}>{v}%</td>)}</tr>)}</tbody>
          </table>
        </Table>
      </Disclosure>
    </Card>
  );
}
