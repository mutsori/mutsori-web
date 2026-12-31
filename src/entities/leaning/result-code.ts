import { BANDS, FIELDS, MIN_FIELDS, scoring, type Band, type FieldScores } from "./model";

/** 주소의 # 뒤와 이 브라우저에 남기는 결과. 문항별 답은 담지 않는다. */
export type Result = { version: number; band: Band; fields: FieldScores };

/**
 * 코드는 `설문 버전(36진수)-전체 판정(0~4)분야 점수 열 개`다.
 * 분야 점수는 100을 더해 36진수 두 자로 적고, 답이 부족한 분야는 zz로 적는다. 예) 2-12s1e2s462s1e002s2s2s2s
 */
const NONE = "zz";
const SHAPE = new RegExp(`^([1-9a-z][0-9a-z]{0,2})-([0-${BANDS.length - 1}])([0-9a-z]{${FIELDS.length * 2}})$`);
const LONGEST = 3 + 2 + FIELDS.length * 2;

export function encodeResult({ version, band, fields }: Result) {
  const scores = FIELDS.map(field => {
    const score = fields[field];
    return score === null ? NONE : (score + 100).toString(36).padStart(2, "0");
  });
  return `${version.toString(36)}-${BANDS.indexOf(band)}${scores.join("")}`;
}

/**
 * 주소와 저장소의 값은 누구나 고칠 수 있으므로 모양, 범위, 버전을 모두 확인하고 하나라도 다르면 없는 것으로 본다.
 * latest는 지금 설문의 버전이다. 그보다 뒤의 버전은 읽지 않는다.
 */
export function decodeResult(code: unknown, latest: number): Result | undefined {
  if (typeof code !== "string" || code.length > LONGEST) return undefined;
  const match = SHAPE.exec(code);
  if (!match) return undefined;
  const version = parseInt(match[1], 36);
  if (version > latest) return undefined;
  const fields = {} as FieldScores;
  const known: number[] = [];
  for (const [i, field] of FIELDS.entries()) {
    const pair = match[3].slice(i * 2, i * 2 + 2);
    const score = pair === NONE ? null : parseInt(pair, 36) - 100;
    if (score !== null && score > 100) return undefined;
    fields[field] = score;
    if (score !== null) known.push(score);
  }
  if (known.length < MIN_FIELDS) return undefined;
  // 전체 점수는 분야 점수의 가중 평균이라 전체 판정이 분야 판정의 범위를 벗어날 수 없다.
  const { bandOf } = scoring(version);
  const at = Number(match[2]);
  if (at < BANDS.indexOf(bandOf(Math.min(...known))) || at > BANDS.indexOf(bandOf(Math.max(...known)))) return undefined;
  return { version, band: BANDS[at], fields };
}
