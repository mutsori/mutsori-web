/**
 * 화면이 서버와 만나는 곳. 브라우저에서 쓰는 요청 함수와 주고받는 타입만 둬요.
 * 이 저장소에서는 가상 구현(mock)에 이어져 있어요.
 */
export { getJson, send } from "./send";
export type { Issue, IssueSummary, Me, Survey } from "@mock/types";
export type { AgeBand, Gender, DemographicsInput } from "@/shared/lib/age";
