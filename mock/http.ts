import "server-only";
import { accountOf, currentUser, type Account } from "./session";

export type Body = Record<string, unknown>;
export const ok = (more: object = {}) => Response.json({ ok: true, ...more });
export const fail = (status: number, error: string, code?: string) => Response.json({ error, code }, { status });

/** 로그인한 계정과 요청 내용을 꺼내 준다. settled는 동네를 고른 뒤에만 할 수 있는 일. */
export async function change(request: Request, settled: boolean, run: (account: Account, body: Body, user: string) => Response | Promise<Response>) {
  const user = await currentUser();
  const account = user && accountOf(user.id);
  if (!account) return fail(401, "로그인이 필요해요.");
  if (settled && !account.district) return fail(409, "사는 동네를 먼저 골라 주세요.", "residence");
  const body: unknown = await request.json().catch(() => null);
  return run(account, body && typeof body === "object" ? (body as Body) : {}, user.id);
}
