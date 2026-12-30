/** 가상 로그인. 서버를 끄면 모두 사라지는 메모리에만 두고, 운영 서버의 로그인과는 관계가 없어요. */
import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { Me } from "./types";

export type Account = Pick<Me, "demographics" | "self" | "diagnosis" | "voices" | "revisions"> & { district?: string };
export type User = { id: string; is_admin: boolean; provider: "demo" };

const SESSION = "ms_session";
/** 화면은 이 쿠키가 있을 때만 /api/me를 불러요. */
const SIGNED_IN = "ms_in";
// 개발 서버가 파일을 다시 읽어도 로그인이 풀리지 않게 전역에 둔다.
const shelf = globalThis as { mutsoriMock?: Map<string, Account> };
const accounts = (shelf.mutsoriMock ??= new Map<string, Account>());

export async function signIn() {
  const id = randomUUID();
  accounts.set(id, { demographics: null, self: null, diagnosis: null, voices: {}, revisions: {} });
  const jar = await cookies();
  const options = { sameSite: "lax", path: "/" } as const;
  jar.set(SESSION, id, { ...options, httpOnly: true });
  jar.set(SIGNED_IN, "1", options);
}

export async function signOut() {
  const jar = await cookies();
  accounts.delete(jar.get(SESSION)?.value ?? "");
  jar.delete(SESSION);
  jar.delete(SIGNED_IN);
}

export async function currentUser(): Promise<User | undefined> {
  const id = (await cookies()).get(SESSION)?.value;
  return id && accounts.has(id) ? { id, is_admin: false, provider: "demo" } : undefined;
}

export const accountOf = (id: string) => accounts.get(id);
export async function profileOf(id: string) {
  const account = accounts.get(id);
  return account?.district ? { district: account.district, demographics: account.demographics !== null } : undefined;
}
