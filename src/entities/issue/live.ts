"use client";
import { mutate } from "swr";
import useSWRImmutable from "swr/immutable";
import { getJson } from "@/shared/api";
import type { DatedResults } from "./model";

const key = (issue: number | string) => `/api/issues/${issue}/results`;

/**
 * 이슈의 공개 결과. 서버 화면이 준 값으로 시작하므로 처음에는 요청하지 않고, 스스로 되묻지도 않는다.
 * refreshResults로 다시 받은 값은 이 탭의 메모리에 남아, 다른 화면에 다녀와 옛 화면이 되살아나도 내 의견이 든 숫자를 쓴다.
 * 서버 화면이 더 새로 만들어졌으면 그쪽을 쓴다.
 */
export function useResults(issue: number, rendered: DatedResults) {
  const { data } = useSWRImmutable<DatedResults>(key(issue), getJson, { fallbackData: rendered, revalidateOnMount: false, shouldRetryOnError: false });
  return data && data.at > rendered.at ? data : rendered;
}

/**
 * 목소리를 내거나 성향·지역을 바꾼 뒤 그 이슈들의 결과만 다시 받는다. 지금 화면에 없는 이슈도 받아 두어 나중에 열 때 새 값을 쓴다.
 * 먼저 떠난 늦은 응답은 SWR이 버리고, 실패하면 전 값이 그대로 남는다. 기다리면 받았거나 포기한 뒤에 끝난다.
 */
export async function refreshResults(...issues: (number | string)[]) {
  await Promise.all(issues.map((issue) => mutate(key(issue), getJson<DatedResults>(key(issue)), { revalidate: false }).catch(() => {})));
}
