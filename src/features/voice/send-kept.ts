import type { Choice } from "@/entities/issue";
import type { Choices } from "./pending";

type Reply = { data: { revision?: number; held?: boolean } | null; error?: undefined } | { error: string; code?: string; status: number };
type Member = { voices: Record<number, number>; revisions: Record<number, number> };

/** 여기서 멈추면 남은 것도 같은 까닭으로 실패한다. 로그인이 풀렸거나, 요청이 너무 잦거나, 가입 단계가 남은 때다. */
const stops = (reply: { code?: string; status: number }) =>
  reply.status === 401 || reply.status === 429 || reply.code === "residence" || reply.code === "demographics";

/**
 * 남겨 둔 의견을 이슈 차례대로 하나씩 보낸다. 보낸 수를 돌려준다.
 * 이미 같은 의견을 낸 이슈는 보내지 않고 지운다. 다른 의견을 낸 이슈는 덮어쓰지 않고 남겨, 그 화면에서 다시 밀게 한다.
 * 성공한 것만 지우므로(sent가 지운다) 실패한 것은 다음에 다시 보낼 수 있다.
 */
export async function sendKept(kept: Choices, me: Member, post: (issue: number, choice: Choice, baseRevision: number) => Promise<Reply>,
  sent: (issue: number, choice: Choice, data: { revision?: number; held?: boolean }) => void | Promise<void>, forget: (issue: number) => void) {
  let count = 0;
  for (const [key, choice] of Object.entries(kept)) {
    const issue = Number(key);
    const saved = me.voices[issue];
    if (saved === choice) { forget(issue); continue; }
    if (saved !== undefined) continue;
    const reply = await post(issue, choice, me.revisions[issue] ?? 0);
    if (reply.error !== undefined) {
      if (stops(reply)) break;
      continue;
    }
    await sent(issue, choice, reply.data ?? {});
    count++;
  }
  return count;
}

let busy = false;
/** 보내는 동안 다시 부르면 아무것도 하지 않고 null을 준다. 개발 모드의 이중 effect나 재렌더에 두 번 보내지 않게 한다. */
export async function sendKeptOnce(...args: Parameters<typeof sendKept>) {
  if (busy) return null;
  busy = true;
  try { return await sendKept(...args); } finally { busy = false; }
}
