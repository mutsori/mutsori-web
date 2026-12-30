/** 요청 한도 문장의 초를 남은 초로 바꾼다. 다 지나면 다시 할 수 있다고 알린다. */
export const waitText = (text: string, left: number) =>
  left > 0 ? text.replace(/\d+초 뒤/, `${left}초 뒤`) : "이제 다시 시도할 수 있어요.";
