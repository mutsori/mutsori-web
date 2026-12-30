import { useState } from "react";
import styled from "styled-components";
import { useMe } from "@/entities/me";
import { birthDateProblem, koreanDay } from "@/shared/lib/age";
import { send, type AgeBand, type DemographicsInput, type Gender, type Me } from "@/shared/api";
import { Button, Checkbox, ErrorText, Field, Input, Segments, Sub, TextButton, toast, WaitText } from "@/shared/ui";

const Form = styled.form`
  display:grid; gap:var(--space-3); margin-top:var(--space-3);
`;
const Actions = styled.div`
  display:flex; flex-wrap:wrap; gap:var(--space-3);
`;
const genders = { m: "남성", f: "여성" };
const age = (band: AgeBand) => band === "70" ? "70대 이상" : band + "대";

export function PersonalInfo({ saved, advance }: { saved: Me["demographics"]; advance?: () => void }) {
  const { refresh } = useMe();
  const [editing, setEditing] = useState(false);
  const [gender, setGender] = useState<Gender>();
  const [birth, setBirth] = useState("");
  const [consent, setConsent] = useState(false);
  const [badBirth, setBadBirth] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function close() {
    setEditing(false);
    setGender(undefined);
    setBirth("");
    setConsent(false);
    setBadBirth(false);
    setErasing(false);
    setError("");
  }
  async function update(input?: DemographicsInput) {
    setBusy(true);
    setError("");
    const result = await send(input ? "POST" : "DELETE", "/api/demographics", input);
    if (result.error !== undefined) setError(result.error);
    else {
      if (advance) { await refresh(); advance(); return; }
      close();
      await refresh();
      toast(input ? "나이대와 성별을 저장했어요" : "나이대와 성별을 지웠어요");
    }
    setBusy(false);
  }
  return (
    <section id="demographics" tabIndex={-1}>
      {!advance && <h2>나이대와 성별</h2>}
      {!editing && !advance ? <>
        {saved ? <p>{age(saved.band)} · {genders[saved.gender]}</p> : <Sub>목소리를 내려면 나이대와 성별이 필요해요.</Sub>}
        <Actions>
          <TextButton disabled={busy} onClick={() => { setEditing(true); }}>{saved ? "다시 입력하기" : "입력하기"}</TextButton>
          {saved && !erasing && <TextButton disabled={busy} onClick={() => { setError(""); setErasing(true); }}>나이와 성별 지우기</TextButton>}
        </Actions>
        {saved && erasing && <Sub>이미 낸 목소리는 남아요. 새로 내거나 바꾸려면 다시 입력해야 해요.</Sub>}
        {saved && erasing && <Actions role="group" aria-label="나이와 성별을 지울까요?">
          <Button type="button" disabled={busy} onClick={() => update()}>지우기</Button>
          <TextButton type="button" disabled={busy} onClick={() => setErasing(false)}>그대로 두기</TextButton>
        </Actions>}
      </> : <Form noValidate onSubmit={event => {
        event.preventDefault();
        const birthDate = birth.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
        const problem = birthDateProblem(birthDate, koreanDay(new Date()));
        setBadBirth(Boolean(problem));
        if (problem) return setError(problem);
        if (!gender) return setError("성별을 골라 주세요.");
        if (!consent) return setError("저장하려면 아래 동의에 체크해 주세요.");
        void update({ birthDate, gender, consent: true });
      }}>
        <Field>생년월일 숫자 8자리
          <Input name="birth" inputMode="numeric" autoComplete="off" placeholder="예) 19900315" aria-invalid={badBirth || undefined}
            value={birth} onChange={event => { setBirth(event.target.value.replace(/\D/g, "").slice(0, 8)); setBadBirth(false); }} />
        </Field>
        <Sub>만 14세 미만은 저장할 수 없어요. 저장한 뒤에는 만 나이대만 보여드려요.</Sub>
        <div role="group" aria-label="성별">성별
          <Segments>{(["m", "f"] as const).map(value => (
            <button type="button" key={value} aria-pressed={gender === value} onClick={() => setGender(value)}>{genders[value]}</button>
          ))}</Segments>
        </div>
        <Sub>생년월일과 성별은 직접 지우거나 탈퇴할 때까지 암호화해 보관해요. 동의하지 않으면 결과만 볼 수 있어요.</Sub>
        <Checkbox checked={consent} onChange={() => setConsent(!consent)}>생년월일과 성별을 저장하고 만 14세 확인과 나이대·성별 통계에 쓰는 데 동의해요.</Checkbox>
        {advance ? <Button disabled={busy} data-variant="solid" type="submit">저장하기</Button> : <Actions><Button disabled={busy} data-variant="solid" type="submit">저장하기</Button><TextButton disabled={busy} type="button" onClick={close}>취소</TextButton></Actions>}
      </Form>}
      {error && <ErrorText role="alert"><WaitText>{error}</WaitText></ErrorText>}
    </section>
  );
}
