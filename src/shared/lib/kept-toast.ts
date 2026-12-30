/** 화면을 새로 불러오면 사라지므로 다음 화면에서 보여 줄 한 줄을 이 탭에만 잠시 둔다. */
const KEY = "mutsori-toast";
export const KEPT_LIFE = 10 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const tab = (): Store | undefined => {
  try { return sessionStorage; } catch { return undefined; }
};

export function keepToast(text: string, now = Date.now(), store = tab()) {
  try { store?.setItem(KEY, JSON.stringify({ text, at: now })); } catch { /* 남기지 못하면 알림만 빠진다 */ }
}

/** 한 번 읽으면 지운다. */
export function takeToast(now = Date.now(), store = tab()): string | null {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return null;
    store?.removeItem(KEY);
    const kept = JSON.parse(raw) as { text?: unknown; at?: unknown };
    return typeof kept.text === "string" && typeof kept.at === "number" && now >= kept.at && now - kept.at < KEPT_LIFE ? kept.text : null;
  } catch { return null; }
}
