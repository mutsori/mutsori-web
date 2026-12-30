import type { Choice } from "@/entities/issue";

/**
 * 로그인과 가입을 마치기 전에 민 의견을 이슈별로 이 브라우저에 둔다.
 * localStorage에만 두고 주소, 쿠키, 통계, 서버로는 보내지 않는다. 가입을 마치면 send-kept가 차례로 보낸다.
 */
const KEY = "mutsori-kept-voices";
export const KEPT_LIFE = 7 * 24 * 60 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type Kept = Record<number, { choice: Choice; at: number }>;
export type Choices = Readonly<Record<number, Choice>>;

/** 저장소를 쓸 수 없는 브라우저에서는 이 탭의 메모리로만 버틴다. */
const disk = (): Store | undefined => {
  try { return localStorage; } catch { return undefined; }
};

function write(kept: Kept, store: Store | undefined) {
  try {
    if (Object.keys(kept).length) store?.setItem(KEY, JSON.stringify(kept));
    else store?.removeItem(KEY);
  } catch { /* 남기지 못하면 이 탭에서만 이어진다 */ }
}

/** 남겨 둔 의견. 7일이 지났거나 모양이 다른 것은 버리고, 버린 것이 있으면 저장소도 고친다. */
export function readKept(now = Date.now(), store = disk()): Kept {
  let raw: string | null | undefined;
  try { raw = store?.getItem(KEY); } catch { return {}; }
  if (!raw) return {};
  const kept: Kept = {};
  let dropped = false;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("모양이 다름");
    for (const [key, value] of Object.entries(parsed as Record<string, { choice?: unknown; at?: unknown } | null>)) {
      const issue = Number(key);
      const fresh = typeof value?.at === "number" && now >= value.at && now - value.at < KEPT_LIFE;
      if (fresh && Number.isInteger(issue) && issue > 0 && [1, 2, 3].includes(value!.choice as number)) kept[issue] = { choice: value!.choice as Choice, at: value!.at as number };
      else dropped = true;
    }
  } catch { dropped = true; }
  if (dropped) write(kept, store);
  return kept;
}

export function keepIn(kept: Kept, issue: number, choice: Choice, now = Date.now(), store = disk()): Kept {
  const next = { ...kept, [issue]: { choice, at: now } };
  write(next, store);
  return next;
}

/** issue를 주지 않으면 모두 지운다. */
export function forgetIn(kept: Kept, issue?: number, store = disk()): Kept {
  const next = issue === undefined ? {} : { ...kept };
  if (issue !== undefined) delete next[issue];
  write(next, store);
  return next;
}

/**
 * 전체 의견에 하나를 더해 그릴, 아직 보내지 않은 내 의견.
 * 내 정보를 확인하는 중이거나 계정에 그 이슈의 의견이 이미 있으면 없다고 답해, 실제 결과와 두 번 더하지 않는다.
 */
export const unsentOf = (me: { voices: Record<number, number> } | null | undefined, choices: Choices, issue: number): Choice | undefined =>
  me === undefined || me?.voices[issue] !== undefined ? undefined : choices[issue];
