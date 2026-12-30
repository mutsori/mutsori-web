"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { refreshResults } from "@/entities/issue";
import { describeResult, DiagnosisMark, FieldScoreList, FIELDS, scoreAnswers, type Answer, type Band } from "@/entities/leaning";
import { useMe } from "@/entities/me";
import { send, type Survey } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { Box, Button, ButtonLink, Checkbox, Disclosure, ErrorText, Stack, Sub, TextLink, toast, WaitText } from "@/shared/ui";
import { QuestionStep } from "./question";
import { Compared, Cover } from "./result-card";
import { skipped } from "./review";
import { ShareDialog } from "./share-dialog";
import { compareKey, readBand, rememberFriend, surveyTitle } from "./sharing";
import { strayTap } from "./tap-guard";

const FieldNames = styled.ul`
  display:flex; flex-wrap:wrap; gap:6px var(--space-4); padding:0; list-style:none; color:var(--sub);
`;
const Heading = styled.h1`
  outline:none; font-size:var(--text-lg); line-height:1.5;
`;
const Intro = styled.h1`
  outline:none; margin-bottom:var(--space-2); max-width:9em; margin-inline:auto;
`;
const Summary = styled.div`
  text-align:center; text-wrap:balance;
`;
/** 두 분야를 비교할 때는 분야 이름 중간보다 쉼표 뒤에서 먼저 줄을 바꾼다. */
function Detail({ children }: { children: string }) {
  const split = children.indexOf(", ");
  if (split < 0) return <p>{children}</p>;
  return <p>{children.slice(0, split + 2)}<span style={{ display: "inline-block" }}>{children.slice(split + 2)}</span></p>;
}

const BadgeTitle = styled.h2`
  display:flex; gap:6px; align-items:center;
`;

type Draft = { step: number; answers: Answer[]; review?: number[] };
const START: Draft = { step: -1, answers: [] };
/** 고른 답을 눈으로 확인할 시간. 움직임을 줄인 설정에서도 그대로 둔다. */
const SHOW_MS = 400;
/** 로그인하러 다녀와도 답이 남도록 이 탭에만 잠시 둔다. 문항이 바뀌면 옛 답은 쓰지 않는다. */
const key = (version: number) => `mutsori-leaning-${version}`;
const store = (version: number, draft: Draft | null) => {
  try { if (draft) sessionStorage.setItem(key(version), JSON.stringify(draft)); else sessionStorage.removeItem(key(version)); } catch { /* 저장할 수 없어도 설문은 이어진다 */ }
};

export function LeaningSurvey({ version, questions, back }: Survey & { back?: string }) {
  const [{ step, answers, review }, setDraft] = useState(START);
  const [friend, setFriend] = useState<Band>();
  const heading = useRef<HTMLHeadingElement>(null);
  const changedAt = useRef(0);
  /* 예약된 넘김이 그사이 바뀐 답을 옛 값으로 덮지 않도록 가장 최근 답을 따로 든다. */
  const latest = useRef(START);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    try {
      const other = readBand(sessionStorage.getItem(compareKey) ?? "");
      setFriend(other);
      const saved = sessionStorage.getItem(key(version));
      if (saved) latest.current = JSON.parse(saved);
      if (other && latest.current.step < 0) latest.current = { step: 0, answers: [] };
      setDraft(latest.current);
    } catch { /* 저장된 답이 없으면 처음부터 */ }
    return () => clearTimeout(timer.current);
  }, [version]);
  const save = (next: Draft) => {
    latest.current = next;
    setDraft(next);
    store(version, next);
  };
  const pause = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
  };
  const update = (next: Draft) => {
    pause();
    if (next.step < 0) {
      setFriend(undefined);
      rememberFriend();
    }
    save(next);
    requestAnimationFrame(() => { heading.current?.focus(); window.scrollTo(0, 0); });
  };

  if (step < 0) {
    return (
      <Stack>
        <Cover>
          <Intro ref={heading} tabIndex={-1}>{surveyTitle}</Intro>
          <p>{FIELDS.length}개 분야 · {questions.length}문항 · 약 5분</p>
        </Cover>
        <Summary>
          <Button data-wide type="button" data-variant="solid" onClick={() => update({ step: 0, answers: [] })}>진단 시작하기</Button>
          <Sub style={{ marginTop: 8 }}>로그인 없이 결과를 보고, 저장은 선택할 수 있어요.</Sub>
        </Summary>
        <div>
          <h2>결과 예시</h2>
          <p style={{ marginTop: 4 }}><b>내 성향은 중도에 가까워요</b></p>
          <Detail>경제·세금은 우파에, 복지·의료는 좌파에 더 가까워요.</Detail>
          <Disclosure>
            <summary>{FIELDS.length}개 분야 보기</summary>
            <FieldNames>{FIELDS.map(f => <li key={f}>{TOPICS[f]}</li>)}</FieldNames>
          </Disclosure>
          <Sub>진보층과 보수층의 답이 갈린 국내 여론조사를 참고했어요. 검증을 마친 심리 검사는 아니에요.</Sub>
          {!back && <TextLink href="/me">프로필에서 성향 직접 고르기</TextLink>}
        </div>
      </Stack>
    );
  }

  if (step < questions.length) {
    const index = review ? review.indexOf(step) : step;
    const count = review?.length ?? questions.length;
    const finish = () => update({ step: questions.length, answers });
    return <QuestionStep heading={heading} question={questions[step]} index={index} count={count}
      answer={answers[step]} review={!!review} finish={finish} pause={pause}
      previous={() => review && index === 0 ? finish() : update({ step: review ? review[index - 1] : step - 1, answers, review })}
      choose={(value, time, detail) => {
        if (strayTap(changedAt.current, time, detail)) return;
        const now = latest.current;
        if (timer.current && now.answers[step] === value) return;
        clearTimeout(timer.current);
        const next = [...now.answers];
        next[step] = value;
        save({ step, answers: next, review });
        timer.current = setTimeout(() => {
          changedAt.current = performance.now();
          const last = index + 1 === count;
          update({ step: last ? questions.length : review ? review[index + 1] : step + 1, answers: next, review: last ? undefined : review });
        }, SHOW_MS);
      }} />;
  }

  const { band, fields } = scoreAnswers(answers, questions, version);
  const { title, detail } = describeResult(band, fields, version);
  const missing = skipped(answers, questions, fields);
  return (
    <Stack>
      {band && friend && <>
        <Heading ref={heading} tabIndex={-1}>나와 친구의 정치 성향</Heading>
        <Compared own={band} friend={friend} />
      </>}
      {band && !friend && <Cover band={band}><Heading ref={heading} tabIndex={-1} aria-label={title}>내 정치 성향은</Heading></Cover>}
      {!band && <Cover><Intro ref={heading} tabIndex={-1}>{title}</Intro><Sub>{detail}</Sub></Cover>}
      {band ? <Summary><Detail>{detail}</Detail></Summary> :
        <Button type="button" data-variant="solid" onClick={() => update({ step: missing[0], answers, review: missing })}>부족한 분야만 다시 보기</Button>}
      <ShareDialog band={band} />
      <section>
        <h2>분야별 성향</h2>
        <Sub>분야를 누르면 관련 이슈가 있는지 볼 수 있어요.</Sub>
        <FieldScoreList version={version} fields={fields} />
      </section>
      {band && <Save back={back} version={version} answers={answers} />}
      <Button type="button" style={{ alignSelf: "flex-start" }} onClick={() => update(START)}>다시 진단하기</Button>
    </Stack>
  );
}

function Save({ answers, version, back }: { back?: string; version: number; answers: Answer[] }) {
  const { me, refresh } = useMe();
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (me === undefined) return null;
  if (!me) return <Box><p style={{ marginBottom: 12 }}>로그인하면 결과를 저장하고 프로필에 진단 완료 배지를 달 수 있어요.</p><ButtonLink data-variant="solid" href="/login?next=/leaning">로그인하기</ButtonLink></Box>;
  if (!me.residence) return <Box><p style={{ marginBottom: 12 }}>저장하려면 사는 지역을 먼저 골라 주세요.</p><ButtonLink data-variant="solid" href="/welcome?next=/leaning">지역 고르기</ButtonLink></Box>;
  return (
    <Box>
      <BadgeTitle>프로필에 배지 달기 <DiagnosisMark /></BadgeTitle>
      <p style={{ marginTop: 4 }}>정치 성향은 법으로 보호하는 민감정보예요. 누구의 성향인지는 표시하지 않고, 성향별 의견과 지역의 평균 성향을 보여줄 때만 써요. 동의하지 않아도 의견은 낼 수 있어요.</p>
      <Checkbox checked={consent} onChange={() => setConsent(!consent)}>성향 정보를 저장하는 데 동의해요.</Checkbox>
      {error && <ErrorText role="alert"><WaitText>{error}</WaitText></ErrorText>}
      <Button type="button" data-variant="solid" disabled={!consent || busy} onClick={async () => {
        setBusy(true);
        setError("");
        const result = await send("POST", "/api/leaning", { method: "diagnosis", version, answers, consent });
        if (result.error !== undefined) { setError(result.error); setBusy(false); return; }
        store(version, null);
        rememberFriend();
        if (!me.held) refreshResults(...Object.keys(me.voices));
        await refresh();
        toast("진단 결과를 저장했어요");
        if (back) router.replace(back);
        else router.push("/me");
      }}>저장하고 배지 받기</Button>
    </Box>
  );
}
