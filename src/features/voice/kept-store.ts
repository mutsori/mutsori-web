"use client";
import { useSyncExternalStore } from "react";
import type { Choice } from "@/entities/issue";
import { forgetIn, keepIn, readKept, type Choices, type Kept } from "./pending";

/**
 * 화면이 함께 보는 상태. choices는 남겨 둔 의견, flushed는 가입을 마친 뒤의 자동 전송이 끝났는지,
 * sent는 이번에 자동으로 보낸 이슈다.
 */
type State = { kept: Kept; choices: Choices; flushed: boolean; sent: readonly number[] };
const EMPTY: State = { kept: {}, choices: {}, flushed: false, sent: [] };
let state: State | undefined;
const listeners = new Set<() => void>();

const withKept = (now: State, kept: Kept): State =>
  ({ ...now, kept, choices: Object.fromEntries(Object.entries(kept).map(([issue, { choice }]) => [issue, choice])) });
/** 처음 읽을 때 저장소에서 가져오며, 그때 지난 것을 지운다. */
const current = () => (state ??= withKept(EMPTY, readKept()));
function change(next: State) {
  state = next;
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const keptChoices = () => current().choices;
export const keepChoice = (issue: number, choice: Choice) => change(withKept(current(), keepIn(current().kept, issue, choice)));
/** 로그아웃과 탈퇴 때에는 issue 없이 불러 모두 지운다. */
export const forgetChoice = (issue?: number) => change(withKept(current(), forgetIn(current().kept, issue)));
export const markSent = (issue: number) => change({ ...current(), sent: [...current().sent, issue] });
export function markFlushed(flushed: boolean) {
  if (current().flushed !== flushed) change({ ...current(), flushed });
}

/** 서버와 첫 렌더는 저장소를 모르므로 빈 값으로 맞춘다. */
export const useKept = () => useSyncExternalStore(subscribe, current, () => EMPTY);
