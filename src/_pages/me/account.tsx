"use client";
import { useState } from "react";
import styled from "styled-components";
import { refreshResults } from "@/entities/issue";
import { BAND_NAMES, DiagnosisMark, FieldScoreList, forgetResult, hue, hueColor } from "@/entities/leaning";
import { HoldNotice, useMe } from "@/entities/me";
import { forgetChoice } from "@/features/voice";
import { send } from "@/shared/api";
import { keepToast } from "@/shared/lib/kept-toast";
import { media, Stack, Box, Button, ButtonLink, Disclosure, ErrorText, Sub, Tag, TextButton, TextLink, toast, WaitText } from "@/shared/ui";
import { PersonalInfo, SelfLeaning } from "@/features/profile";

const Columns = styled.div`
  display:grid; gap:var(--space-6); align-items:start; grid-template-columns:minmax(0,1fr);
  ${media.wide} { grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-10) }
`;
const Actions = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4);
  border-top:1px solid var(--divider); padding-top:var(--space-3); color:var(--sub);
`;
const Title = styled.h1`
  display:flex; align-items:center; gap:var(--space-2);
`;
const Badges = styled.ul`
  display:flex; flex-wrap:wrap; gap:var(--space-2); margin:10px 0 6px; padding:0; list-style:none;
`;
const Result = styled.p`
  font-size:var(--text-profile); font-weight:700;
  ${hueColor}
`;
const Row = styled.div`
  display:flex; gap:var(--space-2);
`;

type Place = "leaning" | "logout" | "leave";

export function Account() {
  const { me, refresh, failed } = useMe();
  const [consent, setConsent] = useState(false);
  const [sure, setSure] = useState(false);
  /** 오류는 누른 단추 옆에 보여 준다. 화면이 길어 위쪽에 두면 보이지 않는다. */
  const [error, setError] = useState<{ at: Place; text: string }>();
  const [busy, setBusy] = useState(false);
  async function run(at: Place, done: string, method: "POST" | "DELETE", url: string, body?: unknown, leave = false) {
    setError(undefined);
    setBusy(true);
    const result = await send<{ next?: string } | null>(method, url, body);
    if (result.error !== undefined) { setBusy(false); return setError({ at, text: result.error }); }
    // 성향이나 계정을 지우면 이 브라우저에 남긴 진단 결과도 지운다. 로그아웃은 그대로 둔다.
    if (method === "DELETE") forgetResult();
    if (leave) {
      // 로그아웃하거나 탈퇴하면 이어서 내려고 남겨 둔 선택도 지운다.
      forgetChoice();
      keepToast(done);
      return location.assign(result.data?.next ?? "/");
    }
    // 이미 낸 의견이 새 성향의 결과로 옮겨 가므로 그 이슈들의 결과를 다시 받는다.
    if (me && !me.held) refreshResults(...Object.keys(me.voices));
    await refresh();
    setBusy(false);
    toast(done);
  }
  const problem = (at: Place) => error?.at === at && <ErrorText role="alert"><WaitText>{error.text}</WaitText></ErrorText>;
  if (me === undefined) return failed
    ? <><p role="alert">내 정보를 불러오지 못했어요.</p><Button type="button" style={{ marginTop: 12 }} onClick={refresh}>다시 시도하기</Button></>
    : <p>불러오고 있어요.</p>;
  if (!me) return <Stack style={{ maxWidth: "var(--page-narrow)", alignItems: "flex-start" }}><h1>내 프로필</h1><p>로그인하면 사는 지역과 성향, 내가 낸 목소리를 볼 수 있어요.</p><ButtonLink data-variant="solid" href="/login?next=/me">로그인하기</ButtonLink></Stack>;
  return (
    <>
      <section>
        <Title>내 프로필 {me.diagnosis && <DiagnosisMark size={26} />}</Title>
        <Badges>
          <li><Tag>{me.provider === "kakao" ? "카카오 계정 인증" : "개발용 계정"}</Tag></li>
          {me.diagnosis && <li><Tag>성향 진단 완료</Tag></li>}
          {me.held && <li><Tag data-tone="warn" data-variant="solid">결과 보류</Tag></li>}
          {me.warned && <li><Tag data-tone="warn" data-variant="subtle">경고</Tag></li>}
        </Badges>
        <Sub>프로필과 배지는 나만 볼 수 있어요. 지금까지 {Object.keys(me.voices).length}개 이슈에 목소리를 냈어요.</Sub>
        <HoldNotice />
      </section>
      <Columns>
        <Stack>
          <section><h2>사는 지역</h2><p>{me.residence?.label ?? "아직 고르지 않았어요."}</p><TextLink href="/welcome?change=1&next=/me">{me.residence ? "지역 바꾸기" : "지역 고르기"}</TextLink></section>
          <section><h2>내가 고른 성향</h2>
            {!me.residence ? <p>사는 지역을 고르면 성향도 고를 수 있어요.</p> : (
              <>
                <SelfLeaning value={me.self ?? undefined} busy={busy} consent={consent} setConsent={setConsent}
                  agreed={me.self !== null || me.diagnosis !== null}
                  choose={side => run("leaning", "성향을 저장했어요", "POST", "/api/leaning", { method: "self", side, consent: true })} />
                {me.diagnosis && <Sub style={{ marginTop: 6 }}>성향별 의견에는 진단 결과가 먼저 쓰여요.</Sub>}
              </>
            )}
          </section>
          {me.residence && <PersonalInfo saved={me.demographics} />}
        </Stack>
        <Box>
          {me.diagnosis ? (
            <>
              <h2>성향 진단 결과</h2>
              <Result data-hue={hue(me.diagnosis.band)}>{BAND_NAMES[me.diagnosis.band]}</Result>
              <Disclosure>
                <summary><span>분야별 결과 보기</span></summary>
                <Sub>분야를 누르면 관련 이슈를 볼 수 있어요.</Sub>
                <FieldScoreList version={me.diagnosis.version} fields={me.diagnosis.fields} />
              </Disclosure>
              <ButtonLink data-wide style={{ marginTop: 8 }} href="/leaning">결과 공유하거나 다시 진단하기</ButtonLink>
            </>
          ) : (
            <>
              <h2>성향 진단</h2>
              <p style={{ margin: "4px 0 16px" }}>10개 분야 30문항에 답하면 분야별 성향을 보여드리고, 프로필에 배지를 달아 드려요.</p>
              <ButtonLink data-variant="solid" data-wide href="/leaning">성향 진단 테스트 하기</ButtonLink>
            </>
          )}
        </Box>
      </Columns>
      {(me.self || me.diagnosis) && <TextButton type="button" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => { setConsent(false); void run("leaning", "성향과 배지를 지웠어요", "DELETE", "/api/leaning"); }}>저장한 성향과 배지 지우기</TextButton>}
      {problem("leaning")}
      <Actions>
        <TextButton type="button" disabled={busy} onClick={() => run("logout", "로그아웃했어요", "POST", "/api/auth/logout", undefined, true)}>로그아웃</TextButton>
        {problem("logout")}
        {sure ? (
          <Box><h2>계정 지우기</h2><p style={{ margin: "4px 0 12px" }}>사는 지역, 성향, 모든 의견이 지워지고 되돌릴 수 없어요. 지운 뒤 카카오로 잠깐 이동해 연결도 끊어요.</p>
            <Row><Button type="button" data-variant="solid" disabled={busy} onClick={() => run("leave", "계정을 지웠어요", "DELETE", "/api/account", undefined, true)}>모두 지우기</Button><Button type="button" disabled={busy} onClick={() => setSure(false)}>취소</Button></Row>
            {problem("leave")}</Box>
        ) : <TextButton type="button" style={{ alignSelf: "flex-start" }} onClick={() => { setError(undefined); setSure(true); }}>계정 지우기</TextButton>}
      </Actions>
    </>
  );
}
