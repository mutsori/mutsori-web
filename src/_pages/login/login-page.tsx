import type { Metadata } from "next";
import { redirect } from "next/navigation";
import styled from "styled-components";
import { DemoLogin } from "./demo-login";
import { currentUser } from "@/shared/api/index.server";
import { HAS_DEMO_LOGIN, HAS_KAKAO } from "@/shared/config";
import { safeNext } from "@/shared/lib/safe-next";
import { Box, ErrorText, KakaoLogin, Narrow, Stack, Sub, TextLink } from "@/shared/ui";

export const metadata: Metadata = { title: "로그인", robots: { index: false } };
const ERRORS: Record<string, string> = { retry: "로그인을 마치지 못했어요. 다시 시도해 주세요.", setup: "카카오 로그인을 아직 준비하고 있어요." };

const LoginStack = styled(Stack)`
  margin-top:var(--space-6); gap:var(--space-8); text-wrap:pretty;
`;

const Group = styled(Stack)`
  gap:var(--space-3);
`;

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  // 이미 로그인했으면 로그인 화면을 다시 보여 주지 않는다. 오류를 안내해야 할 때는 그대로 둔다.
  if (!params.error && await currentUser()) redirect(next);
  const error = Object.hasOwn(ERRORS, String(params.error)) ? ERRORS[String(params.error)] : null;
  const saving = next === "/leaning";
  return (
    <Narrow data-slim><LoginStack>
      <Group>
        <h1>{saving ? "진단 결과를 저장할까요?" : "로그인하고 목소리를 내요"}</h1>
        {saving ? (
          <p>로그인한 뒤 30문항 정치 성향 진단 결과를 저장할지 고를 수 있어요.</p>
        ) : (
          <p>처음 한 번만 지역과 생년월일, 성별을 입력하면 돼요.</p>
        )}
      </Group>
      <Group>
        <div>
          <p><strong>이름, 이메일, 전화번호는 받지 않아요.</strong></p>
          <p>내 의견과 생년월일, 성별은 암호화해 저장해요.</p>
        </div>
        {error && <ErrorText role="alert">{error}</ErrorText>}
        {HAS_KAKAO ? (
          <KakaoLogin next={next} />
        ) : <Box as="p">카카오 로그인을 아직 준비하고 있어요.</Box>}
        {HAS_DEMO_LOGIN && <DemoLogin next={next} />}
        <Sub><TextLink href="/privacy">개인정보 처리 안내</TextLink></Sub>
      </Group>
      {!saving && <div>
        <p><strong>내 정치 성향도 알아봐요</strong></p>
        <Sub>30문항이고 5분쯤 걸려요. 로그인하면 결과를 저장할 수 있어요.</Sub>
      </div>}
    </LoginStack></Narrow>
  );
}
