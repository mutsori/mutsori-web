import { notFound } from "next/navigation";
import { BAND_NAMES, BANDS, type Band } from "@/entities/leaning";

const codes = { left: "l", cleft: "cl", center: "c", cright: "cr", right: "r" } as const satisfies Record<Band, string>;
export const resultParams = () => BANDS.map(band => ({ code: codes[band] }));
export const resultPath = (band: Band) => `/leaning/r/${codes[band]}`;
export const readBand = (code: string) => BANDS.find(band => codes[band] === code);
export type ResultProps = { params: Promise<{ code: string }> };
export async function sharedBand({ params }: ResultProps) {
  return readBand((await params).code) ?? notFound();
}

export const surveyTitle = "내 정치 성향은 어디쯤일까요?";
export const resultTitle = (band: Band) => `내 정치 성향은 ${BAND_NAMES[band]}에 가까워요`;
export const compareKey = "mutsori-compare";
export function rememberFriend(band?: Band) {
  try {
    if (band) sessionStorage.setItem(compareKey, codes[band]);
    else sessionStorage.removeItem(compareKey);
  } catch { /* 비교 없이 진단한다. */ }
}
