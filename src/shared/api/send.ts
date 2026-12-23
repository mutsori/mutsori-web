/** 성공하면 응답 내용을, 실패하면 사용자에게 보여줄 문장과 상태 코드를 돌려준다. */
export async function send<T = unknown>(method: "POST" | "PUT" | "DELETE", url: string, body?: unknown): Promise<{ data: T; error?: undefined } | { error: string; code?: string; status: number }> {
  try {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await response.json().catch(() => null);
    if (response.ok) return { data };
    return { error: data?.error ?? "문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.", code: data?.code, status: response.status };
  } catch {
    return { error: "연결이 끊겼어요. 인터넷을 확인하고 다시 시도해 주세요.", status: 0 };
  }
}

/** 바뀌지 않는 공개 JSON을 받는다. 실패하면 던져서 부르는 쪽이 알 수 있게 한다. */
export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
