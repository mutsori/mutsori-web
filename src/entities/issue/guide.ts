import type { Issue } from "@/shared/api";

export type GuideFields = Pick<Issue, "background" | "point_for" | "point_against">;

export function hasGuide(issue: GuideFields) {
  return Boolean(issue.background.trim() && issue.point_for.trim() && issue.point_against.trim());
}

/** 긴 문장이나 주장 일부가 잘려서 요약으로 보이지 않게 한다. */
export function issueIntro(background: string) {
  const first = background.trim().split(/(?<=[.!?])\s+/, 1)[0];
  return first.length <= 55 && /[.!?]$/.test(first) ? first : "";
}
