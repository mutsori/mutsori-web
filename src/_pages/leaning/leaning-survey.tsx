"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { ANSWERS, BAND_NAMES, DiagnosisMark, FieldScoreList, FIELDS, hue, hueColor, scoreAnswers, type Answer } from "@/entities/leaning";
import { useMe } from "@/entities/me";
import { send, type Survey } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { strayTap } from "./tap-guard";
import { Box, Button, ButtonLink, Checkbox, CheckIcon, ErrorText, Stack, Sub, TextButton } from "@/shared/ui";

const FieldNames = styled.ul`
  display:flex; flex-wrap:wrap; gap:6px var(--space-4); padding:0; list-style:none; color:var(--sub);
`;
const Progress = styled.progress`
  display:block; width:100%; height:6px; border:0; appearance:none; background:var(--line);
  &::-webkit-progress-bar { background:var(--line) }
  &::-webkit-progress-value { background:var(--ink) }
  &::-moz-progress-bar { background:var(--ink) }
  @media (prefers-reduced-motion:no-preference) {
    &::-webkit-progress-value { transition:inline-size .2s ease-out }
  }
`;
/** 문항마다 새로 그려서 앞 문항의 눌림 표시가 같은 자리 단추에 남지 않게 한다. */
const Card = styled.div`
  @media (prefers-reduced-motion:no-preference) {
    animation:leaning-in .15s ease-out;
    @keyframes leaning-in { from { opacity:0 } }
  }
`;
const Question = styled.h1`
  min-height:72px; margin-top:var(--space-2); font-size:var(--text-survey);
`;
const Options = styled.div`
  display:flex; flex-direction:column; gap:var(--space-2); margin-top:var(--space-5);
  button {
    display:flex; align-items:center; justify-content:space-between; gap:var(--space-3);
    min-height:54px; padding:0 var(--space-5); text-align:left;
    border:1px solid var(--field); border-radius:var(--radius-control); background:var(--surface); font-size:var(--text-answer);
  }
  /* 체크 자리는 늘 차지하게 두어 골라도 글자가 움직이지 않는다. */
  svg { flex:none; width:20px; height:20px; visibility:hidden }
  button[aria-pressed=true] { border-color:var(--selected); background:var(--selected); color:var(--on-selected) }
  button[aria-pressed=true] svg { visibility:visible }
`;
const Result = styled.h1`
  font-size:var(--text-score);
  ${hueColor}
`;
const BadgeTitle = styled.h2`
  display:flex; gap:6px; align-items:center;
`;

type Draft = { step: number; answers: Answer[] };
const START: Draft = { step: -1, answers: [] };
/** 고른 답을 눈으로 확인할 시간. 움직임을 줄인 설정에서도 그대로 둔다. */
const SHOW_MS = 400;
/** 로그인하러 다녀와도 답이 남도록 이 탭에만 잠시 둔다. 문항이 바뀌면 옛 답은 쓰지 않는다. */
const key = (version: number) => `mutsori-leaning-${version}`;
const store = (version: number, draft: Draft | null) => {
  try { if (draft) sessionStorage.setItem(key(version), JSON.stringify(draft)); else sessionStorage.removeItem(key(version)); } catch { /* 저장할 수 없어도 설문은 이어진다 */ }
};

export function LeaningSurvey({ version, questions }: Survey) {
  const [{ step, answers }, setDraft] = useState(START);
  const heading = useRef<HTMLHeadingElement>(null);
  const changedAt = useRef(0);
  /* 예약된 넘김이 그사이 바뀐 답을 옛 값으로 덮지 않도록 가장 최근 답을 따로 든다. */
  const latest = useRef(START);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    try { const saved = sessionStorage.getItem(key(version)); if (saved) { latest.current = JSON.parse(saved); setDraft(latest.current); } } catch { /* 저장된 답이 없으면 처음부터 */ }
    return () => clearTimeout(timer.current);
  }, [version]);
  const save = (next: Draft) => {
    latest.current = next;
    setDraft(next);
    store(version, next);
  };
  const update = (next: Draft) => {
    clearTimeout(timer.current);
    timer.current = undefined;
    save(next);
    requestAnimationFrame(() => { heading.current?.focus(); window.scrollTo(0, 0); });
  };

  if (step < 0) {
    return (
      <Stack>
        <div><h1 ref={heading} tabIndex={-1}>성향 진단</h1>
          <p style={{ marginTop: 8 }}>대한민국의 정책 쟁점 {questions.length}개에 답하면 {FIELDS.length}개 분야별로 좌와 우 어느 쪽에 가까운지 보여드려요. 5분쯤 걸려요.</p></div>
        <FieldNames>{FIELDS.map((f) => <li key={f}>{TOPICS[f]}</li>)}</FieldNames>
        <Button type="button" data-variant="solid" style={{ alignSelf: "flex-start" }} onClick={() => update({ step: 0, answers: [] })}>진단 시작하기</Button>
        <Sub>진보층과 보수층의 답이 실제로 갈린 국내 여론조사를 참고해 만들었어요. 검증을 마친 심리 검사는 아니니 참고용으로 봐 주세요. 진단 대신 <Link href="/me">프로필에서 직접 고를</Link> 수도 있어요.</Sub>
      </Stack>
    );
  }
  if (step < questions.length) {
    const question = questions[step];
    return (
      <>
        <Progress value={step} max={questions.length} aria-label="진행 정도" />
        <p style={{ marginTop: 12 }}><b>{TOPICS[question.field]}</b> {step + 1} / {questions.length}</p>
        <Card key={step}>
          <Question ref={heading} tabIndex={-1}>{question.text}</Question>
          <Options>
            {ANSWERS.map(({ label, value }) => (
              <button key={label} type="button" aria-pressed={step < answers.length && answers[step] === value}
                onClick={(event) => {
                  if (strayTap(changedAt.current, event.timeStamp, event.detail)) return;
                  const now = latest.current;
                  /* 기다리는 동안 같은 답을 또 눌러도 한 문항만 넘어간다. */
                  if (timer.current && now.answers[now.step] === value) return;
                  clearTimeout(timer.current);
                  const next = [...now.answers]; next[now.step] = value;
                  save({ step: now.step, answers: next });
                  timer.current = setTimeout(() => {
                    changedAt.current = performance.now();
                    update({ step: now.step + 1, answers: next });
                  }, SHOW_MS);
                }}>{label}<CheckIcon /></button>
            ))}
          </Options>
        </Card>
        <TextButton type="button" style={{ marginTop: 12 }} onClick={() => update({ step: step - 1, answers })}>이전으로</TextButton>
      </>
    );
  }
  const { band, fields } = scoreAnswers(answers, questions, version);
  return (
    <Stack>
      <div><p>진단 결과</p><Result ref={heading} tabIndex={-1} data-hue={hue(band)}>{band ? BAND_NAMES[band] : "답변이 부족해요"}</Result>
        {!band && <p>일곱 분야 이상에서 두 문항씩 답하면 결과가 나와요.</p>}</div>
      <section><h2>분야별 성향</h2><FieldScoreList version={version} fields={fields} /></section>
      {band && <Save version={version} answers={answers} />}
      <Button type="button" style={{ alignSelf: "flex-start" }} onClick={() => update(START)}>다시 진단하기</Button>
    </Stack>
  );
}

function Save({ answers, version }: { version: number; answers: Answer[] }) {
  const { me, refresh } = useMe();
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (me === undefined) return null;
  if (!me) return <Box><p style={{ marginBottom: 12 }}>로그인하면 결과를 저장하고 프로필에 진단 완료 배지를 달 수 있어요.</p><ButtonLink data-variant="solid" href="/login?next=/leaning">로그인하기</ButtonLink></Box>;
  if (!me.residence) return <Box><p style={{ marginBottom: 12 }}>저장하려면 거주지를 먼저 골라 주세요.</p><ButtonLink data-variant="solid" href="/welcome?next=/leaning">거주지 고르기</ButtonLink></Box>;
  return (
    <Box>
      <BadgeTitle>프로필에 배지 달기 <DiagnosisMark /></BadgeTitle>
      <p style={{ marginTop: 4 }}>정치 성향은 법으로 보호하는 민감정보예요. 결과는 나만 볼 수 있고, 성향별 의견을 합쳐서 보여줄 때만 써요. 동의하지 않아도 의견은 낼 수 있어요.</p>
      <Checkbox checked={consent} onChange={() => setConsent(!consent)}>성향 정보를 저장하는 데 동의해요.</Checkbox>
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <Button type="button" data-variant="solid" disabled={!consent || busy} onClick={async () => {
        setBusy(true);
        const result = await send("POST", "/api/leaning", { method: "diagnosis", version, answers, consent });
        if (result.error !== undefined) { setError(result.error); setBusy(false); return; }
        store(version, null);
        await refresh();
        router.push("/me");
      }}>저장하고 배지 받기</Button>
    </Box>
  );
}
