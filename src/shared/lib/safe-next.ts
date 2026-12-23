/** 로그인 뒤 돌아갈 주소. 다른 사이트로 보내는 값은 버린다. */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])[^\\\x00-\x1f]*$/.test(value) || value.startsWith("/api/")) return "/";
  return value;
}
