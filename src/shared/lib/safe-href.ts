/** 본문에 넣을 수 있는 링크인지. http와 https만 받고, 화면과 서버가 같은 함수로 본다. */
export function safeHref(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500 || !/^https?:\/\/[^\s\x00-\x1f]+$/i.test(value)) return false;
  try {
    const { protocol, hostname } = new URL(value);
    return (protocol === "http:" || protocol === "https:") && hostname.length > 0;
  } catch {
    return false;
  }
}
