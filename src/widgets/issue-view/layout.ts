import styled, { css } from "styled-components";
import { media } from "@/shared/ui";

/**
 * 이슈 화면의 틀. PC에서는 왼쪽에 질문부터 전체 의견까지, 오른쪽에 지도를 둔다.
 * 나눌지는 화면이 아니라 본문의 폭으로 정한다. 왼쪽 메뉴를 접거나 글자를 키우면 본문 폭이 달라지기 때문이다.
 */
export const Frame = styled.div`
  max-width:1080px; margin:0 auto; container:issue / inline-size; overflow-wrap:anywhere;
`;

/** 두 칸일 때만 쓰는 스타일. */
export const twoColumns = (rules: ReturnType<typeof css>) => css`
  ${media.desktop} { @container issue (min-width:544px) and (min-width:30rem) { ${rules} } }
`;

const single = css`width:min(100%,456px); margin-inline:auto;`;
/** 격자 위에 놓는 안내 줄. */
export const Lead = styled.div`
  ${single}
  ${twoColumns(css`width:auto;`)}
`;
/* 왼쪽 칸은 456px에서 멈춘다. 더 넓으면 끝까지 미는 거리가 길어진다. */
export const Columns = styled.div`
  display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-8); align-items:start;
  > * { min-width:0; ${single} }
  ${twoColumns(css`
    --column-gap:var(--space-4);
    grid-template-columns:minmax(0,min(456px,(100% - var(--column-gap)) / 2)) minmax(0,1fr); gap:28px var(--column-gap);
    > * { width:auto; margin-inline:0 }
    > [data-full] { grid-column:1/-1 }
  `)}
  ${media.desktop} {
    @container issue (min-width:640px) and (min-width:30rem) { --column-gap:var(--space-6) }
    @container issue (min-width:864px) and (min-width:30rem) { --column-gap:var(--space-8) }
    @container issue (min-width:1024px) and (min-width:30rem) { --column-gap:var(--space-10) }
  }
`;
/** 왼쪽 칸. 지도 필터를 열어도 여기 간격이 늘지 않게 한 묶음으로 둔다. */
export const Left = styled.div`
  display:flex; flex-direction:column; gap:var(--space-8);
  ${twoColumns(css`gap:28px;`)}
`;
