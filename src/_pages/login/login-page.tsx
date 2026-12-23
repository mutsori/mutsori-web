import type { Metadata } from "next";
import { redirect } from "next/navigation";
import styled from "styled-components";
import { DemoLogin } from "./demo-login";
import { currentUser } from "@/shared/api/index.server";
import { HAS_DEMO_LOGIN, HAS_KAKAO } from "@/shared/config";
import { safeNext } from "@/shared/lib/safe-next";
import { Box, buttonStyle, ErrorText, Narrow, Stack, Sub } from "@/shared/ui";

export const metadata: Metadata = { title: "로그인", robots: { index: false } };
const ERRORS: Record<string, string> = { retry: "로그인을 마치지 못했어요. 다시 시도해 주세요.", setup: "카카오 로그인을 아직 준비하고 있어요." };

/** 카카오 로그인 단추 규정이 정한 색과 모서리라서 토큰을 쓰지 않는다. 다크 모드에서도 같다. */
const KakaoLink = styled.a`
  ${buttonStyle}
  border-color:transparent; border-radius:12px; background:#fee500; color:rgb(0 0 0 / 85%);
`;

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  // 이미 로그인했으면 로그인 화면을 다시 보여 주지 않는다. 오류를 안내해야 할 때는 그대로 둔다.
  if (!params.error && await currentUser()) redirect(next);
  const error = Object.hasOwn(ERRORS, String(params.error)) ? ERRORS[String(params.error)] : null;
  return (
    <Narrow data-slim><Stack>
      <h1 style={{ marginTop: 24 }}>로그인하고 목소리 내기</h1>
      <p>계정 하나로 이슈마다 한 번씩 의견을 낼 수 있어요.</p>
      {error && <ErrorText role="alert">{error}</ErrorText>}
      {HAS_KAKAO ? (
        <KakaoLink data-wide href={`/api/auth/kakao?next=${encodeURIComponent(next)}`}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><path fill="#000" d="M9 .6C4.03.6 0 3.713 0 7.552c0 2.388 1.558 4.493 3.932 5.745l-.999 3.648c-.088.322.28.579.563.392l4.377-2.889c.37.036.745.057 1.127.057 4.97 0 9-3.113 9-6.953C18 3.713 13.97.6 9 .6" /></svg>
          카카오 로그인
        </KakaoLink>
      ) : <Box as="p">카카오 로그인을 아직 준비하고 있어요.</Box>}
      {HAS_DEMO_LOGIN && <DemoLogin next={next} />}
      <Sub>카카오 로그인만으로는 국적이나 한 사람이 여러 계정을 쓰는지 확인할 수 없어요. 이름, 이메일, 전화번호는 받지 않아요.</Sub>
    </Stack></Narrow>
  );
}
