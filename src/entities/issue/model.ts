import type { Side } from "@/entities/leaning/@x/issue";

export type Choice = 1 | 2 | 3;

/** 정치 성향은 민감정보라 지역의 평균 성향은 성향을 밝힌 사람이 이만큼 모여야 공개한다. 의견 비율은 1명부터 공개한다. */
export const MIN_LEANING = 5;

/** 선택 번호 1, 2, 3의 이름. */
export const CHOICES = ["찬성", "반대", "잘 모르겠음"];

export type Share = { yes: number; no: number; unsure: number };

/** 세 값을 비례대로 나누되 합이 whole이 되도록 큰 나머지부터 올린다. */
function apportion(weights: number[], whole: number): number[] {
  const sum = weights[0] + weights[1] + weights[2];
  const exact = weights.map((w) => (w / sum) * whole);
  const rounded = exact.map(Math.floor);
  const order = [0, 1, 2].sort((a, b) => exact[b] - rounded[b] - (exact[a] - rounded[a]));
  for (let k = 0, left = whole - (rounded[0] + rounded[1] + rounded[2]); k < left; k++) rounded[order[k]]++;
  return rounded;
}

/** 합이 항상 100이 되는 세 비율. */
export function percentages(counts: number[]): Share {
  const [yes, no, unsure] = apportion(counts, 100);
  return { yes, no, unsure };
}

/**
 * 아직 보내지 않은 내 의견 하나를 더한 전체 의견. 화면에 그릴 때만 쓰고 받은 결과에는 넣지 않는다.
 * 공개 결과에는 비율만 있어 인원을 비율에서 되찾는다. 참여자가 없으면 내 의견만으로 그린다.
 */
export function withVoice({ n, share }: { n: number | null; share: Share | null }, choice: Choice): { n: number; share: Share } {
  const counts = n && share ? apportion([share.yes, share.no, share.unsure], n) : [0, 0, 0];
  counts[choice - 1]++;
  return { n: (n ?? 0) + 1, share: percentages(counts) };
}
export type DistrictResult = { n: number; yes: number; leaning: number | null };
export type GroupResult = (Share & { n: number }) | null;
export type Demographics = {
  asOf: string;
  n: number | null;
  share: Share | null;
  axes: Record<string, string[]>;
  one: Record<string, GroupResult[]>;
  two: Record<string, GroupResult[][]>;
};
export type Results = {
  demographics: Demographics | null;
  n: number | null;
  share: Share | null;
  sides: { side: Side; share: Share | null }[];
  districts: Record<string, DistrictResult>;
};
/** at은 집계를 읽기 시작한 서버 시각(ms)이다. 여러 번 받은 결과 가운데 더 새것을 고르는 데 쓴다. */
export type DatedResults = Results & { at: number };

/** 하루의 전체 비율. day는 한국 날짜(YYYY-MM-DD). */
export type TrendPoint = { day: string; n: number; share: Share };

/** 좌를 고른 비율과 우를 고른 비율의 차이. 12 안쪽이면 중도로 본다. */
export const leaningText = (score: number) => (Math.abs(score) < 12 ? "중도" : `${score < 0 ? "좌" : "우"} ${Math.abs(score)}`);
