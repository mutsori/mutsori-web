"use client";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { SIDOS } from "@/entities/district";
import { leaningText, type Demographics, type DistrictResult } from "@/entities/issue";
import { Button, Segments, Select, subText, TextButton } from "@/shared/ui";

import { active, axes, DateNote, group, label, privacy, titles, type Axis, type Filters } from "./groups";

const Fields = styled.div`
  display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-2);
  @container (max-width:20rem) { grid-template-columns:1fr }
`;
const Head = styled.div`
  display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:var(--space-3);
  div div { ${subText} }
`;
const Filter = styled.div`
  display:flex; flex-direction:column; gap:14px; margin-top:10px; padding:14px; background:var(--soft); border-radius:var(--radius-panel);
  p { ${subText} }
  [role=group] > span { ${subText} }
`;
const MapBox = styled.div`
  margin-top:10px; padding:var(--space-2); background:var(--map-bg); border-radius:var(--radius-panel);
  /* 지도를 불러오기 전부터 전국 지도(map.json의 V, 1020×1690)의 비율로 자리를 잡아 둔다. 지역을 확대해도 이 자리 안에 그려 높이가 바뀌지 않는다. */
  & > div { width:100%; aspect-ratio:1020/1690; max-height:480px }
  svg { display:block; width:100%; height:100% }
  path { cursor:pointer }
  text { font-weight:700; fill:var(--ink); stroke:var(--surface); stroke-linejoin:round; paint-order:stroke; pointer-events:none; text-anchor:middle }
`;
const Scale = styled.div`
  display:flex; flex-wrap:wrap; margin-top:10px; font-size:var(--text-xs); text-align:center; line-height:1.6;
  div { flex:1 1 3.5em }
  i { display:block; height:12px; box-shadow:inset 0 0 0 1px var(--boundary) }
  @container (max-width:19rem) {
    div { flex-basis:100%; display:flex; gap:var(--space-2); align-items:center }
    i { width:1.5em }
  }
`;
const Hidden = styled.p`
  ${subText}
  margin-top:6px;
`;
const Help = styled.p`
  margin-top:10px; font-size:var(--text-md);
`;
const Pick = styled.div`
  margin-top:14px; padding-top:var(--space-3); border-top:2px solid var(--ink);
  h3 { margin:0; font-size:var(--text-lg) }
  p { font-size:var(--text-md) }
`;
const Rows = styled.div`
  display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%, 9.5rem),1fr)); gap:0 var(--space-4); margin-top:var(--space-2);
  button {
    display:flex; align-items:center; gap:var(--space-2); min-height:var(--tap); padding:0 var(--space-1);
    border:0; border-bottom:1px solid var(--line); background:none; font-size:var(--text-base); text-align:left;
  }
  button[aria-pressed=true] { background:var(--active) }
  i { width:12px; height:12px; flex:none; border:1px solid var(--field) }
  span { flex:1; min-width:0 }
`;

type MapData = {
  V: string;
  D: [code: string, name: string, sido: number, path: string, x: number, y: number, label: 0 | 1][];
  S: { n: string; v: string; f: number; x: number; y: number }[];
};
const MODES = {
  yes: {
    title: "찬반", colors: ["var(--map-no)", "var(--no-light)", "var(--map-center)", "var(--yes-light)", "var(--yes)"], labels: ["찬성 35% 미만", "35~46%", "47~52%", "53~64%", "65% 이상"],
    value: (r: DistrictResult) => r.yes, limits: [35, 47, 53, 65], text: (r: DistrictResult) => `${r.yes}%`,
  },
  leaning: {
    title: "좌우 성향", colors: ["var(--left)", "var(--left-light)", "var(--leaning-center)", "var(--right-light)", "var(--right)"], labels: ["좌", "중도좌", "중도", "중도우", "우"],
    value: (r: DistrictResult) => r.leaning, limits: [-39, -11, 12, 40], text: (r: DistrictResult) => (r.leaning === null ? "비공개" : leaningText(r.leaning)),
  },
};
type Mode = keyof typeof MODES;
let cached: Promise<MapData> | undefined;

type Props = {
  results: Record<string, DistrictResult>;
  data: Demographics | null;
  filters: Filters;
  setFilters: (next: Filters) => void;
  selected?: string;
  setSelected: (code?: string) => void;
};

export function ResultMap({ results, data, filters, setFilters, selected, setSelected }: Props) {
  const [map, setMap] = useState<MapData>();
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>("yes");
  const sido = filters.sido ?? -1;
  const keys = active(filters);
  const full = keys.length === 2;
  const grouped = keys.some(a => a !== "sido");
  const current = keys.length && data ? group(data, filters) : null;
  const caption = grouped && data
    ? keys.map(a => label(a, data.axes[a][filters[a]!])).join(" · ")
    : (sido < 0 ? "전국" : SIDOS[sido]) + ", " + MODES[mode].title;
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  function pickProvince(index: number) {
    change("sido", index);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function change(axis: Axis, index: number) {
    const next = { ...filters };
    if (index < 0) delete next[axis];
    else next[axis] = index;
    if (active(next).length > 2) return;
    setFilters(next);
    setSelected();
    if (axis !== "sido") setMode("yes");
  }

  useEffect(() => {
    cached ??= fetch("/map.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    cached.then(setMap, () => { cached = undefined; setFailed(true); });
  }, []);

  const view = MODES[mode];
  const region = map && sido >= 0 ? map.S[sido] : undefined;
  const province = (s: number) => data && group(data, { ...filters, sido: s });
  const fill = (code: string, s: number) => {
    const value = grouped ? province(s)?.yes : results[code] && view.value(results[code]);
    return value == null ? "var(--surface)" : view.colors[view.limits.filter((l) => value >= l).length];
  };
  function edge(color: string) {
    if (color === "var(--surface)") return "var(--hidden-edge)";
    if (color === "var(--left)" || color === "var(--right)") return "var(--surface)";
    return "var(--boundary)";
  }
  const go = (next: number, code?: string) => { setFilters(next < 0 ? {} : { sido: next }); setSelected(code); };
  const chosen = map?.D.find((d) => d[0] === selected);
  const result = selected ? results[selected] : undefined;
  // 전국 지도는 높이 480px에 맞춰 축소돼요. 50 지도 단위가 약 14px예요.
  const size = region?.f ?? 50;

  return (
    <section aria-label="지도">
      <Head>
        <div><h2 ref={heading} tabIndex={-1}>{full ? "선택한 집단" : "지도"}</h2><div>{caption}</div></div>
        <Button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M1.5 4h13M4 8h8M6.5 12h3" /></svg>필터
        </Button>
      </Head>
      {open && (
        <Filter>
          {!grouped && <div role="group" aria-label="지도에 표시할 내용"><span>지도에 표시할 내용</span>
            <Segments>{(Object.keys(MODES) as Mode[]).map((m) => <button key={m} type="button" aria-pressed={m === mode} onClick={() => setMode(m)}>{MODES[m].title}</button>)}</Segments>
          </div>}
          {data && <p role="status">{full ? "두 조건을 골랐어요. 다른 조건을 고르려면 조건 하나를 해제해 주세요." : "두 조건까지 고를 수 있어요. 선거구는 따로 보여드려요."}</p>}
          <Fields>
            {axes.filter(a => data || a === "sido").map(a => (
              <Select key={a} label={titles[a]} value={String(filters[a] ?? -1)}
                disabled={full && filters[a] === undefined} onChange={value => change(a, Number(value))}
                options={[{ label: a === "sido" ? "전국" : "전체", value: "-1" },
                  ...(data?.axes[a] ?? SIDOS).map((v, i) => ({ label: label(a, v), value: String(i) }))]} />
            ))}
          </Fields>
          {filters.age === 0 && <p>10대는 만 14~19세예요.</p>}
          <TextButton type="button" onClick={() => { setMode("yes"); go(-1); }}>처음 설정으로</TextButton>
        </Filter>
      )}
      {!!keys.length && data && !selected && <Pick aria-live="polite">
        {current ? <><h3>{current.n.toLocaleString("ko-KR")}명 이상</h3>
          <p>찬성 {current.yes}% · 반대 {current.no}% · 잘 모르겠음 {current.unsure}%</p></> : <h3>비공개</h3>}
        {grouped ? <DateNote data={data} self={keys.some(k => k === "age" || k === "gender")} /> : <p>{data.asOf} 기준이에요.</p>}
        {full && <TextButton type="button" onClick={() => change(keys[1], -1)}>{titles[keys[1]]} 조건 해제</TextButton>}
      </Pick>}
      {!full && <>
        <MapBox><div>
          {failed && <p>지도를 불러오지 못했어요. 새로고침해 주세요.</p>}
          {map && (
            <svg viewBox={region?.v ?? map.V} role="img" aria-label={grouped ? "시·도별 찬성 비율이에요. 아래 목록에서도 볼 수 있어요." : "지역별 의견 지도예요. 필터에서 지역을 고르면 같은 값을 목록으로 볼 수 있어요."}>
              {map.D.map(([code, , s, path]) => {
                const color = fill(code, s);
                return (
                  <path key={code} d={path} fill={color} stroke={edge(color)} strokeWidth={region ? 1 : 0.35} vectorEffect="non-scaling-stroke" opacity={region && s !== sido ? 0.18 : 1}
                    onClick={() => grouped ? pickProvince(s) : go(s, s === sido ? code : undefined)} />
                );
              })}
              {chosen && <path d={chosen[3]} fill="none" stroke="var(--ink)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />}
              {region
                ? map.D.filter((d) => d[2] === sido && d[6]).map((d) => <text key={d[0]} x={d[4]} y={d[5] + size * 0.35} fontSize={size} strokeWidth={size * 0.28}>{d[1]}</text>)
                : map.S.map((s) => <text key={s.n} x={s.x} y={s.y} fontSize={size} strokeWidth={size * 0.2}>{s.n}</text>)}
            </svg>
          )}
        </div></MapBox>
        <Scale>{view.labels.map((label, k) => <div key={label}><i style={{ background: view.colors[k] }} />{label}</div>)}</Scale>
        {grouped ? <>
          <Help>시·도별 찬성 비율이에요. 지역을 누르면 두 조건의 결과가 나와요.</Help>
          <Rows>{SIDOS.map((name, s) => {
            const row = province(s);
            return <button key={name} type="button" onClick={() => pickProvince(s)}>
              <i style={{ background: fill("", s) }} /><span>{name}</span><b>{row ? row.yes + "%" : "비공개"}</b>
            </button>;
          })}</Rows>
        </> : !region && <Help>지도를 누르면 그 지역이 크게 보여요.</Help>}
        {map && region && (
          <>
            <TextButton type="button" onClick={() => go(-1)}>전국 지도로 돌아가기</TextButton>
            <Pick aria-live="polite">
              <h3>{SIDOS[sido]} {chosen?.[1]}</h3>
              <p>
                {!chosen ? (mode === "yes" ? "숫자는 찬성 비율이에요. " : "") + "지역을 누르면 자세한 결과가 나와요."
                  : !result ? "비공개"
                  : `찬성 ${result.yes}%, 평균 성향 ${result.leaning === null ? "비공개" : leaningText(result.leaning)}, 참여자 ${result.n}명 이상`}
              </p>
            </Pick>
            <Rows>
              {map.D.filter((d) => d[2] === sido).sort((a, b) => a[1].localeCompare(b[1], "ko")).map(([code, name]) => (
                <button key={code} type="button" aria-pressed={code === selected} onClick={() => setSelected(code)}>
                  <i style={{ background: fill(code, sido) }} /><span>{name}</span><b>{results[code] ? view.text(results[code]) : "비공개"}</b>
                </button>
              ))}
            </Rows>
          </>
        )}
      </>}
      <Hidden>{!full && "빈 곳은 비공개예요. "}{privacy}{!full && " 지역 경계는 오마이뉴스가 공개한 2024년 22대 총선 선거구 지도를 썼어요."}</Hidden>
    </section>
  );
}
