/** 서버 컴포넌트가 자료를 읽는 하나뿐인 통로. 이 저장소에서는 가상 자료(mock)를 읽어요. */
import "server-only";

export { getThread, listPosts, popularTags } from "@mock/board";
export { currentUser, profileOf } from "@mock/session";
export { feedIssues, getIssue, getResults, getTrend, issueTitles, listIssues, sitemapIssues, survey } from "@mock/data";
/** 개인정보 안내에 적는 보관 날수 */
export const SIGNAL_DAYS = 30;
export const IP_DAYS = 14;
