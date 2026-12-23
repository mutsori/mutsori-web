import type { Side } from "@/entities/leaning/@x/issue";

export type Choice = 1 | 2 | 3;

/** 이보다 적으면 누가 어떤 의견을 냈는지 짐작할 수 있어 숨긴다. */
export const MIN_GROUP = 30;

export type Share = { yes: number; no: number; unsure: number };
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

/** 하루의 전체 비율. day는 한국 날짜(YYYY-MM-DD). */
export type TrendPoint = { day: string; n: number; share: Share };

/** 좌를 고른 비율과 우를 고른 비율의 차이. 12 안쪽이면 중도로 본다. */
export const leaningText = (score: number) => (Math.abs(score) < 12 ? "중도" : `${score < 0 ? "좌" : "우"} ${Math.abs(score)}`);
