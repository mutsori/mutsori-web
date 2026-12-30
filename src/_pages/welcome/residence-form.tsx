"use client";
import { useState, type FormEvent } from "react";
import { districtLabel, findDistrict } from "@/entities/district";
import { refreshResults } from "@/entities/issue";
import { useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { Button, Checkbox, ErrorText, Stack, Sub, TextLink, WaitText } from "@/shared/ui";
import { NeighborhoodPicker } from "./neighborhood-picker";

export function ResidenceForm({ advance, current }: { advance: () => void; current?: string }) {
  const known = current ? findDistrict(current) : undefined;
  const [district, setDistrict] = useState(known?.code ?? "");
  const [changed, setChanged] = useState(false);
  const [checks, setChecks] = useState([false, false, false]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { me, refresh } = useMe();
  const area = findDistrict(district);
  const check = (k: number, label: string) => (
    <Checkbox checked={checks[k]} onChange={() => setChecks(checks.map((v, j) => (j === k ? !v : v)))}>{label}</Checkbox>
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await send("POST", "/api/residence", { district, truthful: checks[0], adult: checks[1], consent: checks[2] });
    if (result.error !== undefined) { setError(result.error); setBusy(false); return; }
    // 이미 낸 의견이 새 지역의 결과로 옮겨 가므로 그 이슈들의 결과를 다시 받는다.
    if (me && !me.held) refreshResults(...Object.keys(me.voices));
    await refresh();
    advance();
  }

  return (
    <Stack as="form" onSubmit={submit}>
      <div>
        {known && !changed && <Sub style={{ marginBottom: 8 }}>저장된 지역 · {districtLabel(known)}<br />사는 곳을 다시 찾으면 바꿀 수 있어요.</Sub>}
        <NeighborhoodPicker onChange={code => { setChanged(true); setDistrict(code); setChecks([false, false, false]); }} />
        {/* 고른 뒤에 아래가 밀리지 않게 한 줄을 비워 둔다. */}
        <Sub role="status" style={{ marginTop: 8, minHeight: "1.6em" }}>{area && changed ? `내 지역 · ${districtLabel(area)}` : ""}</Sub>
      </div>
      <div>
        {check(0, "실제로 사는 곳을 골랐어요.")}
        {check(1, "만 14세 이상이에요.")}
        {check(2, "주소는 이 기기에서 지역으로 바꾸고 지역만 저장해요. 지역과 이슈별 의견, 기기·접속 정보를 통계와 중복 참여 확인에 쓰는 데 동의해요.")}
        <TextLink href="/privacy" target="_blank">개인정보 처리 안내 보기</TextLink>
      </div>
      {error && <ErrorText role="alert"><WaitText>{error}</WaitText></ErrorText>}
      <Button data-variant="solid" data-wide disabled={busy || !district || checks.includes(false)}>저장하기</Button>
    </Stack>
  );
}
