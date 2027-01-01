import { FIELDS, PER_FIELD, scoreAnswers, type Answer, type Question } from "./model";
import { decodeResult, encodeResult, type Result } from "./result-code";

/**
 * 로그인하지 않아도 다시 볼 수 있게 진단 결과를 이 브라우저에 둔다.
 * localStorage에만 두고 쿠키, 통계, 서버로는 보내지 않는다. 문항별 답은 나중에 프로필에 저장할 때만 쓴다.
 */
export const RESULT_KEY = "mutsori-leaning-result";
/** 코드와 답 서른 개를 적고도 남는 길이. 이보다 긴 값은 읽지 않는다. */
const LONGEST = 400;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Survey = { version: number; questions: readonly Question[] };
/** answers는 지금 설문으로 그 결과가 다시 나올 때만 있다. */
export type SavedResult = { code: string; result: Result; answers?: Answer[] };

const disk = (): Store | undefined => {
  try { return localStorage; } catch { return undefined; }
};

function sameAnswers(value: unknown, code: string, { version, questions }: Survey): value is Answer[] {
  if (!Array.isArray(value) || value.length !== FIELDS.length * PER_FIELD || questions.length !== value.length) return false;
  if (!value.every(answer => answer === null || (Number.isInteger(answer) && Math.abs(answer) <= 2))) return false;
  const { band, fields } = scoreAnswers(value, questions, version);
  return band !== null && encodeResult({ version, band, fields }) === code;
}

/** 남겨 둔 결과. 모양이 다르거나 지금 설문보다 뒤의 버전이면 버리고 저장소에서도 지운다. */
export function readResult(survey: Survey, store = disk()): SavedResult | undefined {
  let raw: string | null | undefined;
  try { raw = store?.getItem(RESULT_KEY); } catch { return undefined; }
  if (!raw) return undefined;
  try {
    if (raw.length > LONGEST) throw new Error("너무 긺");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("모양이 다름");
    const { code, answers } = parsed as { code?: unknown; answers?: unknown };
    const result = decodeResult(code, survey.version);
    if (!result) throw new Error("모양이 다름");
    // 문항이 바뀌었으면 결과만 그 버전의 기준으로 보여 주고 옛 답은 쓰지 않는다.
    return { code: code as string, result, answers: sameAnswers(answers, code as string, survey) ? answers : undefined };
  } catch {
    forgetResult(store);
    return undefined;
  }
}

/** 전체 판정이 나온 결과만 남긴다. 남겼으면 true. */
export function keepResult(code: string, answers: readonly Answer[], store = disk()) {
  try {
    if (!store) return false;
    store.setItem(RESULT_KEY, JSON.stringify({ code, answers }));
    return true;
  } catch { return false; }
}

export function forgetResult(store = disk()) {
  try { store?.removeItem(RESULT_KEY); } catch { /* 지울 것이 없다 */ }
}

/** 진행 중인 답을 탭에 두는 자리. 설문 화면이 쓰고 지운다. */
export const draftKey = (version: number | "") => `mutsori-leaning-${version}`;
/**
 * 서버는 # 뒤와 브라우저에 남긴 결과를 모른다. 진단 화면에 읽을 것이 있거나 로그인해서 프로필의 결과가 있을 수 있으면 서버가 그린 첫 화면을 그리기 전에 표시해 두고,
 * 화면이 그 값을 읽은 뒤 표시를 지운다. 표시가 있는 동안 바뀔 자리를 가린다. 값이 있는지만 보고 어디에도 보내지 않는다.
 */
export const WAIT = "leaning";
export const waitForResult = `try{if(/^\\/leaning(\\/|$)/.test(location.pathname)&&(location.hash.length>1||(location.pathname==="/leaning"&&document.cookie.includes("ms_in=1"))||localStorage.getItem("${RESULT_KEY}")||Object.keys(sessionStorage).some(k=>k.startsWith("${draftKey("")}"))))document.documentElement.dataset.${WAIT}="wait"}catch{}`;
