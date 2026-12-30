/**
 * 몇 번 일어났는지만 세는 이벤트. 레이아웃의 Analytics가 구글 태그를 연결했을 때만 보내고, 꺼져 있으면 아무 일도 없다.
 * 의견, 이슈, 계정 정보는 넣지 않는다. 구글 태그가 스스로 붙이는 지금 화면의 주소와 제목에서 이슈가 드러나지 않게 첫 화면 것으로 덮어쓴다.
 */
export function track(name: "guest_voice" | "join_kakao") {
  try {
    (window as { gtag?: (...args: unknown[]) => void }).gtag?.("event", name, { page_location: location.origin + "/", page_title: "뭇소리", page_referrer: "" });
  } catch { /* 통계를 보내지 못해도 화면은 그대로다 */ }
}
