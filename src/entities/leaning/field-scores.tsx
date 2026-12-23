import Link from "next/link";
import styled, { css } from "styled-components";
import { TOPICS } from "@/shared/config";
import { BAND_NAMES, scoring, FIELDS, type FieldScores } from "./model";

/** 결과 글자에 입히는 좌우 색. data-hue에 hue()의 값을 준다. */
export const hueColor = css`
  &[data-hue=left] { color:var(--left) }
  &[data-hue=right] { color:var(--right) }
`;

const Scores = styled.div`container-type:inline-size;`;
const Axis = styled.div`
  display:flex; justify-content:space-between; margin:var(--space-3) 76px 0 96px; font-size:var(--text-xs); color:var(--sub);
  @container (max-width:19rem) { margin-inline:0 }
`;
const Score = styled(Link)`
  display:flex; align-items:center; gap:var(--space-3); min-height:var(--tap); font-size:var(--text-md); text-decoration:none;
  &:hover > span:first-child { text-decoration:underline }
  & > span:first-child { width:84px }
  @container (max-width:19rem) {
    flex-wrap:wrap; justify-content:space-between; gap:var(--space-2); padding-block:var(--space-3);
    & > span:first-child, & > span:last-child { width:auto }
    & [data-track] { order:1; flex-basis:100% }
  }
  & > span:last-child { text-align:right; font-weight:700; min-width:4em }
  [data-track] { position:relative; flex:1; height:18px; background:var(--score); border-radius:3px }
  [data-track]::after { content:""; position:absolute; left:50%; top:-3px; width:1px; height:24px; background:var(--field) }
  i { position:absolute; top:0; height:18px }
`;

/** 분야를 누르면 해당 분야의 이슈로 이동한다. */
export function FieldScoreList({ fields,version }: { version:number; fields: FieldScores }) {
  return (
    <Scores>
      <Axis aria-hidden><span>좌</span><span>중도</span><span>우</span></Axis>
      {FIELDS.map((field) => {
        const v = fields[field] ?? null;
        return (
          <Score key={field} href={`/topics/${field}`}>
            <span>{TOPICS[field]}</span>
            <span data-track aria-hidden>{v !== null && <i style={{ left: `${v < 0 ? 50 + v / 2 : 50}%`, width: `${Math.abs(v) / 2}%`, background: v < 0 ? "var(--left)" : "var(--right)" }} />}</span>
            <span>{v === null ? "답변 부족" : BAND_NAMES[scoring(version).bandOf(v)]}</span>
          </Score>
        );
      })}
    </Scores>
  );
}
