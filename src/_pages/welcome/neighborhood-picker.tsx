"use client";
import { useEffect, useId, useState } from "react";
import styled from "styled-components";
import {
  buildPlaces, DISTRICTS, districtsNear, findDistrict, searchPlaces, SIDOS, singleDistrict,
  type AreaRow, type Part, type Place,
} from "@/entities/district";
import { Button, Combobox, ErrorText, Select, Stack, Sub, TextButton, type ComboboxOption } from "@/shared/ui";

const Group = styled.div`
  display:grid; gap:var(--space-2);
  [data-choices] { display:flex; flex-wrap:wrap; gap:var(--space-2) }
  button { flex:1 1 auto; min-width:min(100%, 96px); padding:0 var(--space-4) }
`;

const BACK = "\u0000back";
const byName = new Intl.Collator("ko", { numeric: true });
/** 받침이 있으면 '은', 없으면 '는'. 숫자로 끝나는 동 이름은 없다. */
const topic = (word: string) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? "은" : "는");

type Props = {
  /** 선거구가 정해지면 코드를, 아직이면 빈 문자열을 준다. */
  onChange: (code: string) => void;
};

/**
 * 동네를 찾으면 선거구를 알려 준다. 동네 이름과 검색어는 이 화면 안에서만 쓰고 선거구 코드만 위로 올린다.
 * 동네가 여러 선거구에 걸치면 한 번 더 묻고, 공식 자료로 정하지 못한 곳은 선거구를 직접 고르게 한다.
 */
export function NeighborhoodPicker({ onChange }: Props) {
  const id = useId();
  const [places, setPlaces] = useState<Place[]>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const [selected, setSelected] = useState<Place>();
  const [part, setPart] = useState<Part>();
  const [manual, setManual] = useState(false);
  const [sido, setSido] = useState("");
  const [picked, setPicked] = useState("");
  const [region, city] = path;

  useEffect(() => {
    const controller = new AbortController();
    // 전국 목록을 한 번에 받는다. 무엇을 찾는지는 요청에 담기지 않는다.
    fetch("/neighborhoods.json", { signal: controller.signal })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then((rows: AreaRow[]) => setPlaces(buildPlaces(rows)))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  function reset(next?: Place) {
    setSelected(next);
    setPart(undefined);
    setPicked("");
    onChange(next ? singleDistrict(next) ?? "" : "");
  }

  function direct(codes: string[], label: string) {
    return <Select label={label} value={picked} onChange={code => { setPicked(code); onChange(code); }}
      options={codes.map(code => ({ value: code, label: findDistrict(code)!.name }))} />;
  }

  if (manual || failed || !places) {
    const loading = !manual && !failed;
    return (
      <Stack style={{ gap: 12 }}>
        {loading && <Sub role="status">동네 목록을 불러오고 있어요.</Sub>}
        {failed && !manual && (
          <ErrorText role="alert">동네 목록을 불러오지 못했어요. 다시 시도하거나 아래에서 선거구를 직접 골라 주세요.</ErrorText>
        )}
        {!loading && <>
          <Select label="시·도" value={sido} options={SIDOS.map((label, k) => ({ label, value: String(k) }))}
            onChange={value => { setSido(value); setPicked(""); onChange(""); }} />
          {direct(DISTRICTS.filter(d => String(d.sido) === sido).sort((a, b) => byName.compare(a.name, b.name)).map(d => d.code), "국회의원 선거구")}
          <TextButton type="button" style={{ justifySelf: "start", alignSelf: "start" }} onClick={() => {
            setPicked(""); setSido(""); onChange("");
            if (failed) { setFailed(false); setAttempt(attempt + 1); }
            setManual(false);
          }}>{failed && !manual ? "동네 목록 다시 불러오기" : "동네 이름으로 찾기"}</TextButton>
        </>}
      </Stack>
    );
  }

  const scoped = places.filter(p => (!region || p.region === region) && (city === undefined || p.city === city));
  function options(query: string): ComboboxOption[] {
    const leaf = (p: Place, label: string): ComboboxOption => ({
      id: p.kind + p.label, label, selected: p === selected,
      note: p.kind === "administrative" ? "주민센터 이름(행정동)" : undefined,
    });
    if (query.trim()) return searchPlaces(scoped, query).map(p => leaf(p, p.label));
    const branch = (label: string): ComboboxOption => ({ id: label, label, branch: true });
    if (!region) return SIDOS.map(branch);
    const back: ComboboxOption = { id: BACK, label: city ? region : "시·도 목록", back: true };
    // 세종은 시·군·구가 없어 바로 동네를 보여 준다.
    if (city === undefined && region !== "세종") return [back, ...[...new Set(scoped.map(p => p.city))].sort(byName.compare).map(branch)];
    return [back, ...scoped.map(p => leaf(p, p.name))];
  }

  // 조각 이름이 같으면 한 단추로 묶는다. 묶은 조각의 선거구가 서로 다르면 정하지 못한 곳으로 본다.
  const choices: Part[] = [];
  if (selected && !singleDistrict(selected)) {
    for (const piece of selected.parts) {
      const same = choices.find(choice => choice.name === piece.name);
      if (!same) choices.push({ ...piece });
      else if (same.code !== piece.code) same.code = "";
    }
  }
  const unknown = selected && (choices.length > 1 ? part?.code === "" : choices.length === 1);

  return (
    <Stack style={{ gap: 12 }}>
      <Combobox label="사는 동네" value={selected?.label ?? ""}
        placeholder={path.length ? `${path.filter(Boolean).join(" ")}에서 검색` : "읍·면·동 이름 검색"}
        empty="찾는 동네가 없어요. 읍·면·동 이름만 넣어 보세요."
        status={(count, query) => query.trim() ? `${count}곳을 찾았어요.` : `${path.filter(Boolean).join(" ") || "시·도"} 목록 ${count}개`}
        options={options} onClose={() => setPath([])} onClear={() => reset()}
        onChoose={option => {
          if (option.back) return setPath(path.slice(0, -1));
          if (option.branch) return setPath([...path, option.label]);
          reset(places.find(p => p.kind + p.label === option.id));
        }} />
      {choices.length > 1 && selected && (
        <Group role="group" aria-labelledby={id + "-ask"}>
          <p id={id + "-ask"} role="status">
            {selected.kind === "legal"
              ? `${topic(selected.name)} 선거구가 나뉘어요. 어느 행정동에 사세요?`
              : `${topic(selected.name)} 선거구가 나뉘어요. 주소에 적는 동은 어디인가요?`}
          </p>
          {selected.kind === "legal" && <Sub>행정동은 다니는 주민센터(행정복지센터) 이름이에요.</Sub>}
          <div data-choices="">
            {choices.map(choice => (
              <Button type="button" key={choice.name} aria-pressed={part?.name === choice.name}
                onClick={() => { setPart(choice); setPicked(""); onChange(choice.code); }}>{choice.name}</Button>
            ))}
          </div>
        </Group>
      )}
      {unknown && selected && (
        <Group>
          <p role="status">이 동네는 행정구역이 바뀌어서 선거구를 확인하지 못했어요. 선거구를 직접 골라 주세요.</p>
          {direct(districtsNear(places, selected), "국회의원 선거구")}
        </Group>
      )}
      <TextButton type="button" style={{ alignSelf: "start" }} onClick={() => { reset(); setManual(true); }}>
        동네를 찾을 수 없나요? 선거구 직접 고르기
      </TextButton>
    </Stack>
  );
}
