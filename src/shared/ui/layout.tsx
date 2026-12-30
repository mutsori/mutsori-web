import styled, { css } from "styled-components";
import { media } from "./tokens";

/** 화면의 묶음을 위에서 아래로 쌓는다. */
export const Stack = styled.div`
  display:flex; flex-direction:column; gap:22px; min-width:0;
`;

/** 옅은 면으로 묶은 안내나 양식. */
export const Box = styled.section`
  padding:var(--space-5) var(--space-4); background:var(--soft); border-radius:var(--radius-panel);
`;

/** 지도와 목록처럼 넓게 쓰는 화면. */
export const Wide = styled.div`
  max-width:var(--page-wide); margin:0 auto; padding:var(--space-5) var(--space-4) var(--space-10);
  ${media.desktop} { padding:var(--space-8) var(--space-8) 48px }
`;

/** 글과 양식처럼 좁게 읽는 화면. 로그인처럼 더 좁은 양식은 data-slim을 준다. */
export const Narrow = styled.div`
  max-width:var(--page-narrow); margin:0 auto; padding:var(--space-5) var(--space-4) 48px;
  &[data-slim] { max-width:var(--page-slim) }
  ${media.desktop} {
    &[data-slim] { padding-top:calc(2 * var(--space-8)) }
    &:not([data-slim]) {
      margin-left:max(0px, (100% - var(--page-wide)) / 2);
      padding:var(--space-8) var(--space-8) 48px;
      max-width:calc(var(--page-narrow) + 2 * var(--space-8));
    }
    &[data-survey]:not([data-slim]) { max-width:864px }
  }
`;

/** 소개와 안내처럼 제목과 문단이 이어지는 글. */
export const Prose = styled.div`
  line-height:1.75; text-wrap:pretty;
  h2 { margin-top:var(--space-8) }
  p, li { margin-top:var(--space-3) }
  ul { padding-left:var(--space-5) }
`;

/** 덧붙이는 작은 글씨. */
export const subText = css`
  color:var(--sub); font-size:var(--text-sm); line-height:1.6;
`;
export const Sub = styled.p`${subText}`;
