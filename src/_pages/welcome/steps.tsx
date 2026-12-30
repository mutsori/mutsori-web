"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styled from "styled-components";
import { refreshResults } from "@/entities/issue";
import type { Side } from "@/entities/leaning";
import { useMe } from "@/entities/me";
import { PersonalInfo, SelfLeaning } from "@/features/profile";
import { send } from "@/shared/api";
import { Button, ButtonLink, Modal, ErrorText, Stack, Sub, toast, WaitText } from "@/shared/ui";
import { ResidenceForm } from "./residence-form";

const Back = styled(Link)`
  display:inline-flex; gap:10px; align-items:center; min-height:var(--tap); margin-bottom:var(--space-1);
  font-size:var(--text-md); font-weight:500; text-decoration:none;
  span { font-size:var(--text-xl) }
  &:hover { text-decoration:underline }
`;

const titles = ["사는 지역을 알려 주세요", "나이대와 성별", "정치 성향"];

/** current가 있으면 그 지역만 바꾼다. 가입을 마치지 않고 다시 들어온 사람은 남은 단계(start)부터 이어 간다. */
export function Steps({ next, current, start = 1 }: { next: string; current?: string; start?: 1 | 2 | 3 }) {
  const { me } = useMe();
  const router = useRouter();
  const [step, setStep] = useState<number>(current ? 1 : start);
  const heading = useRef<HTMLHeadingElement>(null);
  const title = titles[step - 1];
  const progress = current ? "" : `${step}/3 · ${step < 3 ? "필수" : "선택"}`;
  const finish = () => router.replace(next);
  // 성향을 이미 저장했거나 진단하러 가는 길이면 다시 묻지 않는다.
  const known = Boolean(me?.self || me?.diagnosis) || next.startsWith("/leaning");
  useEffect(() => {
    if (current) return;
    document.title = `${progress} · ${title} | 뭇소리`;
    if (step > start) {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [current, progress, start, step, title]);

  return <Stack>
    <div>
      <Back replace href={next}><span aria-hidden>←</span> 돌아가기</Back>
      {progress && <Sub>{progress}</Sub>}
      {/* 화면 읽기를 위해 초점만 옮긴다. 누르는 것이 아니라 테두리는 그리지 않는다. */}
      <h1 ref={heading} tabIndex={-1} style={{ outline: "none" }} aria-label={progress ? progress + " · " + title : undefined}>{title}</h1>
      <p style={{ marginTop: 8 }}>{step === 1
        ? "목소리를 지역별로 모아 보여 드려요. 아파트 이름이나 도로명 주소로 찾으면 되고, 동·호수는 필요 없어요."
        : step === 2 ? "나이대와 성별에 따라 의견이 어떻게 다른지 보여 드리고, 만 14세 이상인지 확인하는 데 써요."
        : "정치 성향에 따라 의견이 어떻게 다른지 보여 드려요. 밝히지 않아도 목소리를 낼 수 있어요."}</p>
    </div>
    {step === 1 && <ResidenceForm current={current} advance={current ? () => { toast("지역을 바꿨어요"); finish(); } : () => setStep(2)} />}
    {step === 2 && <PersonalInfo saved={null} advance={known ? finish : () => setStep(3)} />}
    {step === 3 && <ChooseLeaning next={next} finish={finish} />}
  </Stack>;
}

const Actions = styled.div`
  display:flex; flex-wrap:wrap; gap:var(--space-2); margin-top:var(--space-5);
  > * { flex:1 1 9rem; padding:var(--space-2); text-align:center }
  @media (max-width:559px) { flex-direction:column; > * { flex:auto } }
`;

type Answer = Side | "none" | "unsure";

export function offerSurvey(answer: Answer, offered: boolean) {
  return !offered || answer === "unsure";
}

function ChooseLeaning({ next, finish }: { next: string; finish: () => void }) {
  const { me, refresh } = useMe();
  const [side, choose] = useState<Answer>();
  const [prompt, setPrompt] = useState<"new" | "open" | "dismissed">("new");
  const trigger = useRef<HTMLElement | null>(null);
  function select(answer: Answer) {
    choose(answer);
    setError("");
    if (answer === "none" || answer === "unsure") setConsent(false);
    if (offerSurvey(answer, prompt !== "new")) setPrompt("open");
  }
  function dismiss() {
    setPrompt("dismissed");
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <Stack as="form" onSubmit={async event => {
    event.preventDefault();
    if (!side) return setError("하나를 골라 주세요.");
    if (side === "none" || side === "unsure") return finish();
    if (!consent) return setError("저장하려면 동의에 체크해 주세요.");
    setBusy(true);
    setError("");
    const result = await send("POST", "/api/leaning", { method: "self", side, consent: true });
    if (result.error !== undefined) { setError(result.error); setBusy(false); return; }
    if (me && !me.held) refreshResults(...Object.keys(me.voices));
    await refresh();
    finish();
  }}>
    <div onClickCapture={event => {
      if (event.target instanceof HTMLButtonElement) trigger.current = event.target;
    }}>
      <SelfLeaning value={side} choose={select} decline={() => select("none")} unsure={() => select("unsure")}
        consent={consent} setConsent={setConsent} busy={busy} />
    </div>
    <Modal open={prompt === "open"} title="잠깐! 30문항으로 성향을 자세히 알아볼까요?"
      onDismiss={dismiss}>
      <Sub>5분쯤 걸려요.</Sub>
      <Actions>
        <ButtonLink data-variant="solid" href={`/leaning?next=${encodeURIComponent(next)}`} replace>30문항 진단하기</ButtonLink>
        <Button type="button" onClick={dismiss}>
          {side === "none" || side === "unsure" ? "진단 없이 할게요" : "고른 대로 할게요"}
        </Button>
      </Actions>
    </Modal>
    {error && <ErrorText role="alert"><WaitText>{error}</WaitText></ErrorText>}
    <Button disabled={busy} data-variant="solid" type="submit">완료하기</Button>
  </Stack>;
}
