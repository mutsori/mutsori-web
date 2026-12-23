"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { districtLabel, findDistrict } from "@/entities/district";
import { useMe } from "@/entities/me";
import { send } from "@/shared/api";
import { Button, Checkbox, ErrorText, Stack, Sub, TextLink } from "@/shared/ui";
import { NeighborhoodPicker } from "./neighborhood-picker";

export function ResidenceForm({ next, current }: { next: string; current?: string }) {
  const known = current ? findDistrict(current) : undefined;
  const [district, setDistrict] = useState(known?.code ?? "");
  const [changed, setChanged] = useState(false);
  const [checks, setChecks] = useState([false, false, false]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { refresh } = useMe();
  const area = findDistrict(district);
  const check = (k: number, label: string) => (
    <Checkbox checked={checks[k]} onChange={() => setChecks(checks.map((v, j) => (j === k ? !v : v)))}>{label}</Checkbox>
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await send("POST", "/api/residence", { district, truthful: checks[0], adult: checks[1], consent: checks[2] });
    if (result.error !== undefined) { setError(result.error); setBusy(false); return; }
    await refresh();
    router.push(next);
  }

  return (
    <Stack as="form" onSubmit={submit}>
      <div>
        {known && !changed && <Sub style={{ marginBottom: 8 }}>저장된 지역 · {districtLabel(known)}<br />동네를 다시 고르면 바꿀 수 있어요.</Sub>}
        <NeighborhoodPicker onChange={code => { setChanged(true); setDistrict(code); setChecks([false, false, false]); }} />
        <Sub role="status" style={{ marginTop: 8 }}>{area && changed ? `집계 지역 · ${districtLabel(area)}` : ""}</Sub>
      </div>
      <div>
        {check(0, "실제로 사는 곳을 골랐어요.")}
        {check(1, "만 14세 이상이에요.")}
        {check(2, "동네는 선거구로 바꿔 선거구만 저장해요. 선거구와 이슈별 의견, 기기·접속 정보를 결과 집계와 중복 참여 확인에 쓰는 데 동의해요.")}
        <TextLink href="/privacy" target="_blank">개인정보 처리 안내 보기</TextLink>
      </div>
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <Button data-variant="solid" data-wide disabled={busy || !district || checks.includes(false)}>저장하기</Button>
    </Stack>
  );
}
