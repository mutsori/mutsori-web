import type { Choice } from "@/entities/issue";

/**
 * 로그인이나 동네 고르기를 하러 떠나기 전에 누른 선택을 잠시 둔다.
 * 이 탭의 sessionStorage에만 두고 주소, 쿠키, 통계, 서버로는 보내지 않는다.
 * 돌아오면 고른 채로 되살리기만 하고, 다시 밀기 전에는 저장하지 않는다.
 */
const KEY = "mutsori-pending-voice";
export const PENDING_LIFE = 30 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** 저장소를 쓸 수 없는 브라우저에서는 아무것도 남기지 않고 예전처럼 동작한다. */
const tab = (): Store | undefined => {
  try { return sessionStorage; } catch { return undefined; }
};

export function keepChoice(issue: number, choice: Choice, now = Date.now(), store = tab()) {
  try { store?.setItem(KEY, JSON.stringify({ issue, choice, at: now })); } catch { /* 남기지 못하면 다시 고르면 된다 */ }
}

export function forgetChoice(store = tab()) {
  try { store?.removeItem(KEY); } catch { /* 지울 것이 없다 */ }
}

/** 이 이슈에 남겨 둔 선택. 30분이 지났거나 모양이 다르면 지우고 null을 준다. */
export function recallChoice(issue: number, now = Date.now(), store = tab()): Choice | null {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return null;
    const kept = JSON.parse(raw) as { issue?: unknown; choice?: unknown; at?: unknown };
    const fresh = typeof kept.at === "number" && now >= kept.at && now - kept.at < PENDING_LIFE;
    if (!fresh || !Number.isInteger(kept.issue) || ![1, 2, 3].includes(kept.choice as number)) {
      forgetChoice(store);
      return null;
    }
    return kept.issue === issue ? (kept.choice as Choice) : null;
  } catch {
    forgetChoice(store);
    return null;
  }
}
