/**
 * 화면 폭 기준. CSS 변수는 @media 조건에 쓸 수 없어 여기 둔다.
 * 색, 글자, 간격, 모서리, 그림자, 크기는 src/_app/globals.css의 CSS 변수다.
 */
export const media = {
  /** 휴대폰. 버튼을 화면 폭에 맞추고 묶음 여백을 줄인다. */
  phone: "@media (max-width:540px)",
  /** 왼쪽 메뉴가 보이는 폭. */
  desktop: "@media (min-width:900px)",
  /** 내 프로필을 두 칸으로 나누는 폭. 이슈 화면은 본문 폭으로 나눈다(widgets/issue-view/layout.ts). */
  wide: "@media (min-width:1200px)",
} as const;
