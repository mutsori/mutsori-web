export const AGE_BANDS = ["10", "20", "30", "40", "50", "60", "70"] as const;
export type AgeBand = typeof AGE_BANDS[number];
export type Gender = "m" | "f";
export type DemographicsInput = { birthDate: string; gender: Gender; consent: true };

// 두 날짜는 YYYY-MM-DD. 평년에는 02-29를 지나 처음 맞는 날이 03-01이다.
export function ageOn(birth: string, day: string) {
  return Number(day.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(day.slice(5) < birth.slice(5));
}
export const bandOf = (age: number): AgeBand => AGE_BANDS[Math.min(6, Math.floor(age / 10) - 1)];

/** 생년월일을 저장할 수 없는 이유. 저장할 수 있으면 빈 문자열. 화면과 서버가 같은 문장을 쓴다. */
export function birthDateProblem(birth: string, day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return "생년월일을 숫자 8자리로 입력해 주세요.";
  const date = new Date(birth);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== birth) return "달력에 없는 날짜예요. 생년월일을 확인해 주세요.";
  const age = ageOn(birth, day);
  if (birth > day || age > 120) return "생년월일을 확인해 주세요.";
  if (age < 14) return "만 14세부터 저장할 수 있어요.";
  return "";
}
/** 한국 날짜(YYYY-MM-DD). */
export const koreanDay = (now: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(now);

export function validBirthDate(birth: string, day: string) {
  return birthDateProblem(birth, day) === "";
}
