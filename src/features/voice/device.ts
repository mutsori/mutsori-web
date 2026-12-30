/**
 * 같은 기계를 가려내는 약한 신호. 브라우저가 갱신돼도 바뀌지 않는 값만 쓰고, 서버에서 일방향으로 바꿔 저장한다.
 * 화면을 돌리면 가로와 세로가 바뀌는 기기가 있어 짧은 쪽을 앞에 둔다.
 */
export const deviceTraits = () =>
  [navigator.platform, Math.min(screen.width, screen.height), Math.max(screen.width, screen.height), screen.colorDepth, devicePixelRatio,
    navigator.hardwareConcurrency, navigator.maxTouchPoints, Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language].join("|").slice(0, 500);
