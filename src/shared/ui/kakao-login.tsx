import styled from "styled-components";
import { buttonStyle } from "./controls";

/** 카카오 로그인 단추 규정이 정한 색과 모서리라서 토큰을 쓰지 않는다. 다크 모드에서도 같다. */
const KakaoLink = styled.a`
  ${buttonStyle}
  border-color:transparent; border-radius:12px; background:#fee500; color:rgb(0 0 0 / 85%);
`;

export function KakaoLogin({ next, onClick }: { next: string; onClick?: () => void }) {
  return (
    <KakaoLink data-wide onClick={onClick} href={`/api/auth/kakao?next=${encodeURIComponent(next)}`}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path fill="#000" d="M9 .6C4.03.6 0 3.713 0 7.552c0 2.388 1.558 4.493 3.932 5.745l-.999 3.648c-.088.322.28.579.563.392l4.377-2.889c.37.036.745.057 1.127.057 4.97 0 9-3.113 9-6.953C18 3.713 13.97.6 9 .6" /></svg>
      카카오 로그인
    </KakaoLink>
  );
}
