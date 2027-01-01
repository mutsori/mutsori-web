"use client";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import styled from "styled-components";
import { refreshResults } from "@/entities/issue";
import {
  BAND_NAMES, decodeResult, describeResult, DiagnosisMark, draftKey, encodeResult, FieldScoreList, FIELDS, forgetResult, keepResult, readResult, scoreAnswers, WAIT,
  type Answer, type Band, type SavedResult,
} from "@/entities/leaning";
import { useMe } from "@/entities/me";
import { send, type Me, type Survey } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { Box, Button, ButtonLink, Checkbox, Disclosure, ErrorText, Stack, Sub, TextButton, TextLink, toast, WaitText } from "@/shared/ui";
import { QuestionStep } from "./question";
import { Compared, Cover, waiting } from "./result-card";
import { skipped } from "./review";
import { ShareDialog } from "./share-dialog";
import { compareKey, readBand, rememberFriend, resultPath, surveyTitle } from "./sharing";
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
const Start = styled(Stack)`${waiting}`;
const Kept = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-4);
`;

type Draft = { step: number; answers: Answer[]; review?: number[] };
const START: Draft = { step: -1, answers: [] };
/** 고른 답을 눈으로 확인할 시간. 움직임을 줄인 설정에서도 그대로 둔다. */
const SHOW_MS = 400;
/** 진행 중인 답은 이 탭에만 둔다. 문항이 바뀌면 옛 답은 쓰지 않는다. 전체 판정이 나오면 이 브라우저에 남기고 여기서는 지운다. */
const store = (version: number, draft: Draft | null) => {
  try { if (draft) sessionStorage.setItem(draftKey(version), JSON.stringify(draft)); else sessionStorage.removeItem(draftKey(version)); } catch { /* 저장할 수 없어도 설문은 이어진다 */ }
};
const isAnswer = (value: unknown) => value === null || (Number.isInteger(value) && Math.abs(value as number) <= 2);
function readDraft(version: number, count: number): Draft {
  try {
    const draft: Partial<Draft> | null = JSON.parse(sessionStorage.getItem(draftKey(version)) ?? "null");
    const within = (step: unknown) => Number.isInteger(step) && (step as number) >= 0 && (step as number) < count;
    if (draft && (draft.step === -1 || draft.step === count || within(draft.step))
      && Array.isArray(draft.answers) && draft.answers.length <= count && draft.answers.every(isAnswer)
      && (draft.review === undefined || (Array.isArray(draft.review) && draft.review.length > 0 && draft.review.length <= count && draft.review.every(within)))) {
      return draft as Draft;
    }
  } catch { /* 저장된 답이 없으면 처음부터 */ }
  return START;
}
/** 주소의 # 뒤만 바꾼다. 물음표 뒤는 그대로 두고 방문 기록을 늘리지 않는다. */
function address(code?: string) {
  const next = location.pathname + location.search + (code ? "#" + code : "");
  if (next !== location.pathname + location.search + location.hash) history.replaceState(null, "", next);
}
/** stored가 false면 이 브라우저에 남기지 못했거나 프로필에서 가져온 결과다. */
type Mine = SavedResult & { stored: boolean };
/** 프로필에 저장한 결과. 다른 기기에서도 로그인하면 이어서 보인다. */
function profileResult(me: Me | null | undefined, version: number): Mine | undefined {
  if (!me?.diagnosis) return undefined;
  const code = encodeResult(me.diagnosis);
  const result = decodeResult(code, version);
  return result && { code, result, stored: false };
}

export function LeaningSurvey({ version, questions, back }: Survey & { back?: string }) {
  const router = useRouter();
  const { me, failed } = useMe();
  const [{ step, answers, review }, setDraft] = useState(START);
  const [friend, setFriend] = useState<Band>();
  /** 이 브라우저에 남긴 결과. 처음 화면에서 다시 진단하려는 동안에는 비운다. */
  const [mine, setMine] = useState<Mine>();
  const [leaving, setLeaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const changedAt = useRef(0);
  /* 예약된 넘김이 그사이 바뀐 답을 옛 값으로 덮지 않도록 가장 최근 답을 따로 든다. */
  const latest = useRef(START);
  const shown = useRef<string>(undefined);
  /** 다시 진단하려고 처음 화면으로 갔으면 프로필의 결과를 도로 띄우지 않는다. */
  const restarted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (result?: Mine) => {
    shown.current = result?.code;
    setMine(result);
  };
  /** 전체 판정이 나왔으면 이 브라우저에 남긴다. */
  const settle = (done: Answer[]): Mine | undefined => {
    const { band, fields } = scoreAnswers(done, questions, version);
    if (!band) return undefined;
    const result = { version, band, fields };
    const code = encodeResult(result);
    return { code, result, answers: done, stored: keepResult(code, done) };
  };
  // 저장된 결과는 서버가 모르므로 첫 화면을 그리기 직전에 읽는다.
  useLayoutEffect(() => {
    let other: Band | undefined;
    try { other = readBand(sessionStorage.getItem(compareKey) ?? ""); } catch { /* 비교 없이 진단한다. */ }
    let draft = readDraft(version, questions.length);
    const saved = readResult({ version, questions });
    let result = saved && { ...saved, stored: true };
    if (draft.step >= questions.length) {
      const done = settle(draft.answers);
      if (done) {
        if (done.stored) store(version, null);
        result = done;
        draft = START;
      }
    }
    setFriend(other);
    if (other && draft.step < 0 && !result) draft = { step: 0, answers: [] };
    latest.current = draft;
    setDraft(draft);
    show(result);
    return () => clearTimeout(timer.current);
  }, [version]);
  // 내 정보를 받은 뒤에야 주소의 코드가 내 것인지, 프로필에 저장한 결과가 있는지 안다. 위의 효과 다음에 실행되어야 한다.
  useLayoutEffect(() => {
    const known = me !== undefined || failed;
    const profile = profileResult(me, version);
    const open = (result: Mine) => {
      latest.current = START;
      setDraft(START);
      show(result);
    };
    /** 주소의 코드가 이 브라우저의 결과도 프로필의 결과도 아니면 받은 링크로 보고 결과 링크 화면으로 넘긴다. */
    const arrive = () => {
      const code = location.hash.slice(1);
      const linked = decodeResult(code, version);
      if (linked && code !== shown.current) {
        if (!known) return;
        if (code !== profile?.code) {
          setLeaving(true);
          router.replace(`${resultPath(linked.band)}#${code}`);
          return;
        }
        open(profile);
      }
      // 문항에 답하기 시작했으면 그것이 먼저다.
      if (profile && !shown.current && !restarted.current && !latest.current.answers.length) open(profile);
      if (shown.current && latest.current.step < 0) address(shown.current);
      if (known || shown.current || latest.current.step >= 0) delete document.documentElement.dataset[WAIT];
    };
    arrive();
    addEventListener("hashchange", arrive);
    return () => removeEventListener("hashchange", arrive);
  }, [version, me, failed]);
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
    const done = next.step >= questions.length ? settle(next.answers) : undefined;
    if (next.step < 0) {
      restarted.current = true;
      setFriend(undefined);
      rememberFriend();
    }
    if (done || next.step < 0) {
      show(done);
      address(done?.code);
    }
    latest.current = done ? START : next;
    setDraft(latest.current);
    store(version, done?.stored ? null : next);
    requestAnimationFrame(() => { heading.current?.focus(); window.scrollTo(0, 0); });
  };
  const erase = () => {
    forgetResult();
    store(version, null);
    update(START);
    toast("이 기기에서 결과를 지웠어요");
  };

  if (leaving) return null;

  if (step < 0 && !mine) {
    return (
      <Start>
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
      </Start>
    );
  }

  if (step >= 0 && step < questions.length) {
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

  // 남긴 결과는 그 결과가 나온 버전의 기준으로 읽는다. 답이 부족한 결과는 남기지 않아 이 탭의 답으로 그린다.
  const kept = step < 0 ? mine : undefined;
  const { version: edition, band, fields } = kept?.result ?? { version, ...scoreAnswers(answers, questions, version) };
  const { title, detail } = describeResult(band, fields, edition);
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
      <ShareDialog band={band} code={kept?.code} />
      <section>
        <h2>분야별 성향</h2>
        <Sub>분야를 누르면 관련 이슈가 있는지 볼 수 있어요.</Sub>
        <FieldScoreList version={edition} fields={fields} />
      </section>
      {kept && <Save back={back} version={version} kept={kept} />}
      <Kept>
        <Button type="button" onClick={() => update(START)}>다시 진단하기</Button>
        {kept?.stored && <TextButton type="button" onClick={erase}>이 기기에서 결과 지우기</TextButton>}
      </Kept>
    </Stack>
  );
}

function Save({ kept: { code, result, answers }, version, back }: { back?: string; version: number; kept: Mine }) {
  const { me, refresh } = useMe();
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (me === undefined) return null;
  const old = me?.diagnosis;
  const renewed = result.version !== version && "문항이 바뀌었어요. ";
  if (old && encodeResult(old) === code) return <Box>
    <BadgeTitle>프로필에 저장한 결과예요 <DiagnosisMark /></BadgeTitle>
    {renewed && <Sub>{renewed}다시 진단하면 새 결과로 바꿀 수 있어요.</Sub>}
    <TextLink href="/me">내 프로필 보기</TextLink>
  </Box>;
  if (!answers) return <Sub>{renewed}다시 진단하면 프로필에 저장할 수 있어요.</Sub>;
  if (!me) return <Box><p style={{ marginBottom: 12 }}>로그인하면 결과를 저장하고 프로필에 진단 완료 배지를 달 수 있어요.</p><ButtonLink data-variant="solid" href="/login?next=/leaning">로그인하기</ButtonLink></Box>;
  if (!me.residence) return <Box><p style={{ marginBottom: 12 }}>저장하려면 사는 지역을 먼저 골라 주세요.</p><ButtonLink data-variant="solid" href="/welcome?next=/leaning">지역 고르기</ButtonLink></Box>;
  return (
    <Box>
      {old ? <>
        <h2>프로필의 결과 바꾸기</h2>
        <p style={{ marginTop: 4, marginBottom: 12 }}>프로필에는 전에 한 진단 결과({BAND_NAMES[old.band]})가 저장되어 있어요.</p>
      </> : <>
        <BadgeTitle>프로필에 배지 달기 <DiagnosisMark /></BadgeTitle>
        <p style={{ marginTop: 4 }}>정치 성향은 법으로 보호하는 민감정보예요. 누구의 성향인지는 표시하지 않고, 성향별 의견과 지역의 평균 성향을 보여줄 때만 써요. 동의하지 않아도 의견은 낼 수 있어요.</p>
        <Checkbox checked={consent} onChange={() => setConsent(!consent)}>성향 정보를 저장하는 데 동의해요.</Checkbox>
      </>}
      {error && <ErrorText role="alert"><WaitText>{error}</WaitText></ErrorText>}
      <Button type="button" data-variant="solid" disabled={(!old && !consent) || busy} onClick={async () => {
        setBusy(true);
        setError("");
        const result = await send("POST", "/api/leaning", { method: "diagnosis", version, answers, consent: true });
        if (result.error !== undefined) { setError(result.error); setBusy(false); return; }
        store(version, null);
        rememberFriend();
        if (!me.held) refreshResults(...Object.keys(me.voices));
        await refresh();
        toast(old ? "프로필의 결과를 바꿨어요" : "진단 결과를 저장했어요");
        if (back) router.replace(back);
        else router.push("/me");
      }}>{old ? "이 결과로 바꾸기" : "저장하고 배지 받기"}</Button>
    </Box>
  );
}
