/**
 * 문항이 바뀐 직후의 누름은 앞 문항을 두 번 누른 것으로 보고 넘긴다.
 * 같은 자리에 다음 문항의 선택지가 오기 때문에, 막지 않으면 읽지도 않은 문항에 답이 들어간다.
 * 키보드로 누르면 click의 detail이 0이라 막지 않는다.
 */
export const GUARD_MS = 400;
export const strayTap = (changedAt: number, now: number, detail: number) => detail > 0 && now - changedAt < GUARD_MS;
