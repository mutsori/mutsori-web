"use client";
import { useState } from "react";
import styled from "styled-components";
import { BAND_NAMES, DiagnosisMark, FieldScoreList, hue, hueColor, SIDE_NAMES, SIDES, type Side } from "@/entities/leaning";
import { HoldNotice, useMe } from "@/entities/me";
import { forgetChoice } from "@/features/voice";
import { send } from "@/shared/api";
import { Box, Button, ButtonLink, Checkbox, Disclosure, ErrorText, Sub, Tag, TextButton, TextLink } from "@/shared/ui";
import { PersonalInfo } from "./demographics";

const Title = styled.h1`
  display:flex; align-items:center; gap:var(--space-2);
`;
const Badges = styled.ul`
  display:flex; flex-wrap:wrap; gap:var(--space-2); margin:10px 0 6px; padding:0; list-style:none;
`;
/** 스스로 고르는 좌, 중도, 우. 고른 쪽은 그 색으로 채운다. */
const Sides = styled.div`
  display:grid; grid-template-columns:repeat(3,1fr); gap:var(--space-2); margin-top:var(--space-2);
  button {
    --c:var(--unsure); min-height:52px; border:2px solid var(--c); border-radius:var(--radius-control);
    background:var(--surface); color:var(--c); font-weight:700;
  }
  [data-side=left] { --c:var(--left) }
  [data-side=right] { --c:var(--right) }
  [aria-pressed=true] { background:var(--c); color:var(--surface) }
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
  async function run(at: Place, method: "POST" | "DELETE", url: string, body?: unknown, leave = false) {
    setError(undefined);
    setBusy(true);
    const result = await send<{ next?: string } | null>(method, url, body);
    if (result.error !== undefined) { setBusy(false); return setError({ at, text: result.error }); }
    if (leave) {
      // 로그아웃하거나 탈퇴하면 이어서 내려고 남겨 둔 선택도 지운다.
      forgetChoice();
      return location.assign(result.data?.next ?? "/");
    }
    await refresh();
    setBusy(false);
  }
  const problem = (at: Place) => error?.at === at && <ErrorText role="alert">{error.text}</ErrorText>;
  if (me === undefined) return failed
    ? <><p role="alert">내 정보를 불러오지 못했어요.</p><Button type="button" style={{ marginTop: 12 }} onClick={refresh}>다시 시도하기</Button></>
    : <p>불러오고 있어요.</p>;
  if (!me) return <><h1>내 프로필</h1><p>로그인하면 거주지와 성향, 내가 낸 목소리를 볼 수 있어요.</p><ButtonLink data-variant="solid" href="/login?next=/me">로그인하기</ButtonLink></>;
  const agreed = consent || me.self !== null || me.diagnosis !== null;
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
      <section><h2>거주지</h2><p>{me.residence?.label ?? "아직 고르지 않았어요."}</p><TextLink href="/welcome?next=/me">{me.residence ? "거주지 바꾸기" : "거주지 고르기"}</TextLink></section>
      <section><h2>내가 고른 성향</h2>
        {!me.residence ? <p>거주지를 고르면 성향도 고를 수 있어요.</p> : (
          <>
            <Sides role="group" aria-label="내가 고른 성향">
              {SIDES.map((side: Side) => <button key={side} type="button" data-side={side} aria-pressed={me.self === side} disabled={!agreed || busy} onClick={() => run("leaning", "POST", "/api/leaning", { method: "self", side, consent: true })}>{SIDE_NAMES[side]}</button>)}
            </Sides>
            {me.self === null && me.diagnosis === null && (
              <Checkbox checked={consent} onChange={() => setConsent(!consent)}>민감정보인 정치 성향을 저장하고 성향별 의견 집계에 쓰는 데 동의해요.</Checkbox>
            )}
            {me.diagnosis && <Sub style={{ marginTop: 6 }}>성향별 의견에는 진단 결과가 먼저 쓰여요.</Sub>}
          </>
        )}
      </section>
      {me.residence && <PersonalInfo saved={me.demographics} />}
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
            <ButtonLink data-wide style={{ marginTop: 8 }} href="/leaning">다시 진단하기</ButtonLink>
          </>
        ) : (
          <>
            <h2>성향 진단</h2>
            <p style={{ margin: "4px 0 16px" }}>10개 분야 30문항에 답하면 분야별 성향을 보여드리고, 프로필에 배지를 달아 드려요.</p>
            <ButtonLink data-variant="solid" data-wide href="/leaning">성향 진단 테스트 하기</ButtonLink>
          </>
        )}
      </Box>
      {(me.self || me.diagnosis) && <TextButton type="button" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => { setConsent(false); void run("leaning", "DELETE", "/api/leaning"); }}>저장한 성향과 배지 지우기</TextButton>}
      {problem("leaning")}
      <Button type="button" disabled={busy} onClick={() => run("logout", "POST", "/api/auth/logout", undefined, true)}>로그아웃</Button>
      {problem("logout")}
      {sure ? (
        <Box><h2>계정 지우기</h2><p style={{ margin: "4px 0 12px" }}>거주지, 성향, 모든 의견이 지워지고 되돌릴 수 없어요. 지운 뒤 카카오로 잠깐 이동해 연결도 끊어요.</p>
          <Row><Button type="button" data-variant="solid" disabled={busy} onClick={() => run("leave", "DELETE", "/api/account", undefined, true)}>모두 지우기</Button><Button type="button" disabled={busy} onClick={() => setSure(false)}>취소</Button></Row>
          {problem("leave")}</Box>
      ) : <TextButton type="button" style={{ alignSelf: "flex-start" }} onClick={() => { setError(undefined); setSure(true); }}>계정 지우기</TextButton>}
    </>
  );
}
