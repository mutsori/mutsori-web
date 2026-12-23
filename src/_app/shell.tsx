import styled from "styled-components";
import { media } from "@/shared/ui";

/** 모든 화면을 감싸는 틀. 왼쪽 메뉴와 본문, 푸터의 자리를 정한다. */
export const Skip = styled.a`
  position:absolute; left:-9999px;
  &:focus { left:8px; top:8px; z-index:20; padding:10px; background:var(--surface) }
`;

export const DemoBar = styled.div`
  background:var(--banner); color:var(--banner-text); font-size:var(--text-xs); line-height:1.45; padding:7px var(--space-4); text-align:center;
`;

export const Shell = styled.div`
  flex:1 0 auto; display:grid; grid-template-columns:minmax(0,1fr);
  ${media.desktop} {
    grid-template-columns:var(--sidebar) minmax(0,1fr);
    /* 왼쪽 메뉴가 화면에 붙어 있을 때 안내 띠 높이만큼 줄인다. */
    &[data-banner] { --banner-height:calc(1.45 * var(--text-xs) + 14px) }
  }
`;

export const PageColumn = styled.div`
  min-width:0; display:flex; flex-direction:column;
  main { flex:1 0 auto }
`;

export const Footer = styled.footer`
  width:100%; max-width:var(--page-wide); margin:0 auto; padding:var(--space-4) var(--space-4) var(--space-10); font-size:var(--text-xs); color:var(--sub);
  a { display:inline-flex; align-items:center; min-height:var(--tap); margin-right:var(--space-5) }
  ${media.desktop} { padding:var(--space-4) var(--space-8) var(--space-10) }
`;

/** 오류와 없는 주소 화면의 안내 문장. */
export const Notice = styled.p`
  margin:var(--space-3) 0;
`;
