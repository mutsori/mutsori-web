"use client";
import { useId } from "react";
import styled from "styled-components";
import { Checkbox, Segments, Sub } from "@/shared/ui";
import { STANCES, type Stance } from "./model";

const Picker = styled.div`
  [data-choices] { margin-top:0 }
  [aria-pressed=true][data-stance="1"] { background:var(--yes); color:var(--surface) }
  [aria-pressed=true][data-stance="2"] { background:var(--no); color:var(--on-no) }
`;
/** 무엇을 고를지 아직 정하지 않은 상태. 켜기만 하고 고르지 않으면 올릴 수 없다. */
export type StanceChoice = { on: boolean; stance: Stance | null };
export const NO_STANCE: StanceChoice = { on: false, stance: null };
export const stanceError = (choice: StanceChoice) => (choice.on && !choice.stance ? "보여 줄 의견을 골라 주세요." : "");

/**
 * "내 의견 보여주기". 기본은 꺼져 있고 앞에서 고른 값을 기억하지 않는다. 켜면 찬성, 반대, 잘 모르겠음 가운데 하나를 고른다.
 * 기존 이슈에 낸 의견과는 이어지지 않는다.
 */
export function StancePicker({ value, onChange, what }: { value: StanceChoice; onChange: (next: StanceChoice) => void; what: "글" | "댓글" }) {
  const id = useId();
  return (
    <Picker>
      <Checkbox checked={value.on} aria-describedby={value.on ? id : undefined}
        onChange={(event) => onChange({ on: event.target.checked, stance: null })}>내 의견 보여주기</Checkbox>
      {value.on && (
        <>
          <Segments data-choices role="group" aria-label="보여 줄 의견">
            {([1, 2, 3] as const).map((stance) => (
              <button key={stance} type="button" data-stance={stance} aria-pressed={value.stance === stance}
                onClick={() => onChange({ on: true, stance })}>{STANCES[stance]}</button>
            ))}
          </Segments>
          <Sub id={id}>고른 의견이 이 {what} 옆에 누구에게나 보여요. 나중에 끌 수 있어요.</Sub>
        </>
      )}
    </Picker>
  );
}
