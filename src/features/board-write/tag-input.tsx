"use client";
import { useId, useState } from "react";
import styled from "styled-components";
import useSWR from "swr";
import { normalizeTag, TAG, TAGS } from "@/entities/board";
import { getJson } from "@/shared/api";
import { TOPICS } from "@/shared/config";
import { Input, Sub } from "@/shared/ui";

const Box = styled.div`
  & > label { display:block; font-size:var(--text-sm) }
  ul { display:flex; flex-wrap:wrap; gap:var(--space-2); margin:var(--space-2) 0 0; padding:0; list-style:none }
  /* 태그가 없을 때도 한 줄의 자리를 남겨 추가할 때 아래가 밀리지 않는다. */
  ul[data-chosen] { min-height:var(--tap) }
  li button {
    display:inline-flex; align-items:center; gap:6px; min-height:var(--tap); padding:0 var(--space-3);
    border:1px solid var(--field); border-radius:var(--radius-pill); background:var(--surface); font-size:var(--text-sm);
  }
  [data-chosen] button { border-color:var(--ink); font-weight:500 }
  [data-empty] { display:flex; align-items:center; color:var(--sub); font-size:var(--text-sm) }
`;
/** 이슈의 분야 열 가지도 태그로 권한다. */
const BASE: string[] = Object.values(TOPICS);

/** 태그를 1~5개 단다. 직접 쓰거나 많이 쓰인 태그와 분야에서 고른다. 쉼표, 띄어쓰기, Enter로 넣는다. */
export function TagInput({ value, onChange, invalid, describedBy }: { value: string[]; onChange: (tags: string[]) => void; invalid?: boolean; describedBy?: string }) {
  const [term, setTerm] = useState("");
  const [error, setError] = useState("");
  const id = useId();
  const { data: popular = [] } = useSWR<string[]>("/api/board/tags", getJson, { revalidateOnFocus: false, shouldRetryOnError: false });
  const full = value.length >= TAGS.max;
  const typed = normalizeTag(term) ?? term.trim().replace(/^#+/, "").toLowerCase();
  const suggestions = [...new Set([...popular, ...BASE])].filter((tag) => !value.includes(tag) && (!typed || tag.includes(typed))).slice(0, 8);

  function add(raw: string) {
    if (!raw.trim()) return;
    const tag = normalizeTag(raw);
    if (!tag) return setError(`태그는 글자와 숫자로 ${TAG.min}~${TAG.max}자까지 쓸 수 있어요.`);
    setTerm("");
    if (value.includes(tag)) return setError("");
    if (full) return setError(`태그는 ${TAGS.max}개까지 달 수 있어요.`);
    setError("");
    onChange([...value, tag]);
  }
  return (
    <Box>
      <label htmlFor={id}>태그 <Sub as="span">({value.length}/{TAGS.max})</Sub></label>
      <Input id={id} value={term} placeholder="예: 부동산" autoComplete="off" enterKeyHint="done" maxLength={40}
        aria-invalid={invalid || Boolean(error)} aria-describedby={`${id}-help${describedBy ? ` ${describedBy}` : ""}`}
        onChange={(event) => {
          const next = event.target.value;
          // 한글을 조합하는 동안에는 쉼표나 띄어쓰기가 조합의 일부일 수 있어 끝난 뒤에 본다.
          if (!(event.nativeEvent as InputEvent).isComposing && /[,\s]$/.test(next)) return add(next.slice(0, -1));
          setTerm(next); setError("");
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") { event.preventDefault(); add(term); }
          if (event.key === "Backspace" && !term && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => add(term)} />
      <Sub id={`${id}-help`} role={error ? "alert" : undefined} style={error ? { color: "var(--error)" } : undefined}>
        {error || `${TAGS.min}~${TAGS.max}개를 달아 주세요. 쉼표나 Enter로 넣어요.`}
      </Sub>
      <ul data-chosen aria-label="단 태그">
        {value.length === 0 && <li data-empty>아직 단 태그가 없어요.</li>}
        {value.map((tag) => (
          <li key={tag}><button type="button" aria-label={`${tag} 태그 빼기`} onClick={() => onChange(value.filter((one) => one !== tag))}>#{tag}<span aria-hidden="true">×</span></button></li>
        ))}
      </ul>
      {suggestions.length > 0 && !full && (
        <ul aria-label="추천 태그">
          {suggestions.map((tag) => <li key={tag}><button type="button" onClick={() => add(tag)}>#{tag}</button></li>)}
        </ul>
      )}
    </Box>
  );
}
