import { useState } from "react";
import styled from "styled-components";
import { ShareBar, type Demographics, type GroupResult, type Results } from "@/entities/issue";
import { SIDE_NAMES } from "@/entities/leaning";
import { Disclosure, Segments } from "@/shared/ui";

export const titles = { sido: "지역", side: "성향", age: "나이대", gender: "성별" };
export type Axis = keyof typeof titles;
export type Filters = Partial<Record<Axis, number>>;
export const axes = Object.keys(titles) as Axis[];
export const active = (filters: Filters) => axes.filter(axis => filters[axis] !== undefined);
export function label(axis: Axis, value: string) {
  if (axis === "age") return value === "70" ? "70대 이상" : value + "대";
  if (axis === "gender") return value === "m" ? "남성" : "여성";
  if (axis === "side") return SIDE_NAMES[value as keyof typeof SIDE_NAMES];
  return value;
}

// 서버 표의 축 순서로만 읽는다. 숨긴 칸은 다른 합계로 채우지 않는다.
export function group(data: Demographics, filters: Filters): GroupResult {
  const [a, b, third] = active(filters);
  if (!a || third) return null;
  const i = filters[a]!;
  return b ? data.two[a + "×" + b]?.[i]?.[filters[b]!] ?? null : data.one[a][i];
}
export const privacy = "30명보다 적거나, 적은 집단이 드러나지 않게 숨겼어요.";
/** 나이나 성별로 나눠 볼 때만 스스로 입력한 값이라고 덧붙인다. */
export function DateNote({ data, self = true }: { data: Demographics; self?: boolean }) {
  return <p>{data.asOf} 기준으로 전체 의견과 다를 수 있어요.{self && " 나이와 성별은 스스로 입력한 값이에요."}</p>;
}

const Opinion = styled.div`
  margin-top:var(--space-4);
  > div { display:flex; flex-wrap:wrap; align-items:baseline; gap:var(--space-1) var(--space-3); margin-bottom:6px; font-variant-numeric:tabular-nums }
  strong { margin-right:auto }
  span { font-size:var(--text-sm); color:var(--sub) }
  b { color:var(--ink); font-size:var(--text-base) }
  @container (max-width:19rem) { strong { flex-basis:100% } }
`;
const Band = styled.div`
  display:grid; grid-template-columns:minmax(0,1fr) 4em; align-items:center; gap:var(--space-2);
  margin-top:var(--space-3); font-size:var(--text-sm);
  small { display:block; color:var(--sub); font-size:var(--text-xs) }
  b { text-align:right }
  [data-track] { grid-column:1/-1; background:var(--soft); border-radius:4px; overflow:hidden }
  i { display:block; height:6px; background:var(--sub) }
`;
export function Comparison({ results, filters }: { results: Results; filters: Filters }) {
  const [choice, setChoice] = useState<Axis>("side");
  const data = results.demographics;
  const [first, second] = active(filters);
  if (second || (first && !data)) return null;
  const options = axes.filter(a => a !== "sido" && a !== first);
  const axis = options.includes(choice) ? choice : options[0];
  const snapshot = first || axis !== "side" ? data : null;
  const rows = snapshot ? snapshot.axes[axis].map((value, i) => {
    const result = group(snapshot, { ...filters, [axis]: i });
    return { name: label(axis, value), share: result, n: result?.n };
  }) : results.sides.map(({ side, share }) => ({ name: SIDE_NAMES[side], share, n: undefined }));
  const total = data && (first ? group(data, filters)?.n : data.n);
  const hidden = rows.every(row => !row.share);
  return (
    <section id="groups">
      <h2>{first && data ? label(first, data.axes[first][filters[first]!]) + " · " : ""}{titles[axis]}{axis !== "gender" && "별"} 찬반</h2>
      {data && <Segments role="group" aria-label="찬반 비교 기준">
        {options.map(a => <button key={a} type="button" aria-pressed={a === axis} onClick={() => setChoice(a)}>{titles[a]}</button>)}
      </Segments>}
      <div aria-live="polite">
        {hidden ? <p>{titles[axis]}{axis !== "gender" && "별"} 결과는 모두 비공개예요.</p> : rows.map(({ name, share }) => (
          <Opinion key={name}>
            <div>
              <strong>{name}</strong>
              {share ? <>
                <span>찬성 <b>{share.yes}%</b></span>
                <span>반대 <b>{share.no}%</b></span>
                <span>모름 {share.unsure}%</span>
              </> : <span>비공개</span>}
            </div>
            {share && <ShareBar share={share} thin />}
          </Opinion>
        ))}
        {axis === "age" && <p>10대는 만 14~19세예요.</p>}
        {snapshot && <DateNote data={snapshot} />}
        {!hidden && !!total && axis !== "side" && <Disclosure>
          <summary>참여자 구성 보기</summary>
          <p>해당 조건의 참여자 중 각 집단이 차지하는 비율이에요. 인원은 10명 단위로 내리고 미입력과 비공개 집단은 표시하지 않아요.</p>
          {rows.map(({ name, n }) => {
            if (!n) return null;
            const percent = Math.round(n / total * 100);
            return <Band key={name}>
              <span>{name}<small>{n.toLocaleString("ko-KR")}명 이상</small></span>
              <b>{percent ? percent + "%" : "1% 미만"}</b>
              <span data-track aria-hidden><i style={{ width: percent + "%" }} /></span>
            </Band>;
          })}
        </Disclosure>}
        {!data && <p>이슈 공개 다음 날부터 100명 이상 모이면 나이대와 성별도 볼 수 있어요.</p>}
      </div>
    </section>
  );
}
