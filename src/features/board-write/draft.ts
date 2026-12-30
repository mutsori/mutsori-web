import type { RichDoc } from "@/entities/board";

/** 쓰던 글. 이 브라우저에만 7일 동안 두고, 올리면 지운다. "내 의견 보여주기"는 기억하지 않는다. */
export type Draft = { title: string; body: RichDoc | null; tags: string[] };
const KEY = "mutsori-board-draft";
const KEEP = 7 * 24 * 60 * 60 * 1000;

export function loadDraft(): Draft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved || typeof saved.at !== "number" || Date.now() - saved.at > KEEP) { localStorage.removeItem(KEY); return null; }
    return {
      title: typeof saved.title === "string" ? saved.title : "",
      body: saved.body && typeof saved.body === "object" ? saved.body : null,
      tags: Array.isArray(saved.tags) ? saved.tags.filter((tag: unknown) => typeof tag === "string") : [],
    };
  } catch {
    return null;
  }
}
export function saveDraft(draft: Draft) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...draft, at: Date.now() })); } catch { /* 저장소를 못 쓰면 이 탭에만 남는다 */ }
}
export function clearDraft() {
  try { localStorage.removeItem(KEY); } catch { /* 없는 것과 같다 */ }
}
