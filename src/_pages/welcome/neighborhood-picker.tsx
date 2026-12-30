"use client";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import {
  areaOf, buildPlaces, DISTRICTS, districtsNear, findDistrict, placeOf, roadCode, searchPlaces, SIDOS, singleDistrict,
  type Address, type AreaRow, type Part, type Place, type RoadRow,
} from "@/entities/district";
import { Button, Combobox, ErrorText, Select, Stack, Sub, TextButton, type ComboboxOption } from "@/shared/ui";
import { AddressSearch } from "./address-search";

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
 * 주소나 동네를 찾으면 선거구를 알려 준다. 주소 검색은 카카오 화면이 하고, 돌려받은 주소는 이 화면 안에서만 쓴다. 위로는 선거구 코드만 올린다.
 * 여러 선거구에 걸친 동네는 도로와 건물번호로 정하고, 그래도 모르면 행정동을 묻는다. 공식 자료로 정하지 못한 곳은 직접 고르게 한다.
 * 화면에서는 선거구를 '지역'이라고 부른다.
 */
export function NeighborhoodPicker({ onChange }: Props) {
  const id = useId();
  const [places, setPlaces] = useState<Place[]>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const [selected, setSelected] = useState<Place>();
  const [part, setPart] = useState<Part>();
  const [mode, setMode] = useState<"address" | "town" | "manual">("address");
  const [address, setAddress] = useState<Address>();
  const [checking, setChecking] = useState(false);
  /** 도로와 건물번호로 지역을 정했다. */
  const [settled, setSettled] = useState(false);
  // 확인하는 사이에 다른 곳을 고르면 앞의 결과를 버린다.
  const turn = useRef(0);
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

  function turnTo(next: typeof mode) {
    reset();
    setPath([]);
    setSido("");
    setMode(next);
  }

  function reset(next?: Place) {
    turn.current++;
    setAddress(undefined);
    setChecking(false);
    setSettled(false);
    setSelected(next);
    setPart(undefined);
    setPicked("");
    onChange(next ? singleDistrict(next) ?? "" : "");
  }

  async function chooseAddress(found: Address) {
    const place = placeOf(places!, found);
    reset(place);
    setAddress(found);
    if (place && singleDistrict(place)) return;
    const mine = turn.current;
    setChecking(true);
    // 여러 지역에 걸친 동네일 때만 전국 도로를 한 번에 받는다. 무엇을 찾는지는 요청에 담기지 않는다.
    const code = await fetch("/roads.json")
      .then(response => response.ok ? response.json() : Promise.reject())
      .then((rows: RoadRow[]) => roadCode(rows, found))
      .catch(() => "");
    if (mine !== turn.current) return;
    setChecking(false);
    if (!code) return;
    setSelected(undefined);
    setSettled(true);
    onChange(code);
  }

  function direct(codes: string[], label: string) {
    return <Select label={label} value={picked} onChange={code => { setPicked(code); onChange(code); }}
      options={codes.map(code => ({ value: code, label: findDistrict(code)!.name }))} />;
  }

  const manual = mode === "manual";
  if (manual || failed || !places) {
    const loading = !manual && !failed;
    return (
      <Stack style={{ gap: 12 }}>
        {loading && <Sub role="status">동네 목록을 불러오고 있어요.</Sub>}
        {failed && !manual && (
          <ErrorText role="alert">동네 목록을 불러오지 못했어요. 다시 시도하거나 아래에서 지역을 직접 골라 주세요.</ErrorText>
        )}
        {!loading && <>
          <Select label="시·도" value={sido} options={SIDOS.map((label, k) => ({ label, value: String(k) }))}
            onChange={value => { setSido(value); setPicked(""); onChange(""); }} />
          {direct(DISTRICTS.filter(d => String(d.sido) === sido).sort((a, b) => byName.compare(a.name, b.name)).map(d => d.code), "지역")}
          <TextButton type="button" style={{ justifySelf: "start", alignSelf: "start" }} onClick={() => {
            if (failed) { setFailed(false); setAttempt(attempt + 1); }
            turnTo("address");
          }}>{failed && !manual ? "동네 목록 다시 불러오기" : "주소로 찾기"}</TextButton>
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
    if (query.trim()) {
      return searchPlaces(scoped, [...path, query].filter(Boolean).join(" ")).map(p => leaf(p, p.label));
    }
    const branch = (label: string): ComboboxOption => ({ id: label, label, branch: true });
    if (!region) return SIDOS.map(branch);
    const back: ComboboxOption = { id: BACK, label: city ? region : "시·도 목록", back: true };
    // 세종은 시·군·구가 없어 바로 동네를 보여 준다.
    if (city === undefined && region !== "세종") return [back, ...[...new Set(scoped.map(p => p.city))].sort(byName.compare).map(branch)];
    return [back, ...scoped.map(p => leaf(p, p.name))];
  }

  // 조각 이름이 같으면 한 단추로 묶는다. 묶은 조각의 선거구가 서로 다르면 정하지 못한 곳으로 본다.
  const choices: Part[] = [];
  if (selected && !checking && !singleDistrict(selected)) {
    for (const piece of selected.parts) {
      const same = choices.find(choice => choice.name === piece.name);
      if (!same) choices.push({ ...piece });
      else if (same.code !== piece.code) same.code = "";
    }
  }
  const unknown = selected && (choices.length > 1 ? part?.code === "" : choices.length === 1);
  // 주소를 골랐는데 동네 자료에 없고 도로로도 정하지 못한 곳.
  const lost = address && !selected && !checking && !settled;
  const near = lost ? districtsNear(places, areaOf(address)) : [];

  return (
    <Stack style={{ gap: 12 }}>
      {mode === "address" ? (
        <AddressSearch value={address} onChoose={chooseAddress} onTown={() => turnTo("town")} />
      ) : (
        <Combobox label="사는 곳" value={selected?.label ?? ""}
          placeholder={path.length ? `${path.filter(Boolean).join(" ")}에서 검색` : "동네 이름"}
          empty="찾는 곳이 없어요. 동 이름만 넣어 보세요. 예: 태평동"
          status={(count, query) => {
            if (!query.trim()) return `${path.filter(Boolean).join(" ") || "시·도"} 목록 ${count}개`;
            return count >= 60 ? "60곳까지만 보여요. 시·군·구 이름을 함께 넣어 보세요." : `${count}곳을 찾았어요.`;
          }}
          options={options} onClose={() => setPath([])} onClear={() => reset()}
          onChoose={option => {
            if (option.back) return setPath(path.slice(0, -1));
            if (option.branch) return setPath([...path, option.label]);
            reset(places.find(p => p.kind + p.label === option.id));
          }} />
      )}
      {checking && <Sub role="status">지역을 확인하고 있어요.</Sub>}
      {choices.length > 1 && selected && (
        <Group role="group" aria-labelledby={id + "-ask"}>
          <p id={id + "-ask"} role="status">
            {selected.kind === "legal"
              ? `${topic(selected.name)} 여러 지역에 걸쳐 있어요. 어느 행정동에 사세요?`
              : `${topic(selected.name)} 여러 지역에 걸쳐 있어요. 주소에 적는 동은 어디인가요?`}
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
          <p role="status">이 동네는 행정구역이 바뀌어서 지역을 확인하지 못했어요. 지역을 직접 골라 주세요.</p>
          {direct(districtsNear(places, selected), "지역")}
        </Group>
      )}
      {lost && (
        <Group>
          <p role="status">이 주소는 지역을 확인하지 못했어요. 지역을 직접 골라 주세요.</p>
          {near.length > 0 && direct(near, "지역")}
        </Group>
      )}
      <TextButton type="button" style={{ alignSelf: "start" }} onClick={() => turnTo(mode === "address" ? "town" : "address")}>
        {mode === "address" ? "동네 이름으로 찾기" : "주소로 찾기"}
      </TextButton>
      {(mode === "town" || lost) && (
        <TextButton type="button" style={{ alignSelf: "start" }} onClick={() => turnTo("manual")}>찾을 수 없나요? 지역 직접 고르기</TextButton>
      )}
    </Stack>
  );
}
