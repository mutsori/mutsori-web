import type { Me } from "@/shared/api";

/**
 * 내 정보를 받는다. 로그인하지 않았다는 답(200 null, 401)만 null로 돌려주고,
 * 연결이 끊겼거나 서버가 잠깐 아픈 때에는 던진다. 그래야 로그아웃한 것처럼 보이지 않고 전에 받은 값을 계속 쓴다.
 */
export async function loadMe(url: string): Promise<Me | null> {
  const response = await fetch(url);
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
