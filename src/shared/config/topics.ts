/** 이슈 분야와 성향 진단 분야를 같은 이름으로 쓴다. */
export const TOPICS = {
  personnel: "인사·사법",
  security: "안보·대북",
  diplomacy: "외교",
  economy: "경제·세금",
  housing: "부동산",
  labor: "노동",
  welfare: "복지·의료",
  education: "교육",
  society: "사회·젠더",
  environment: "환경·에너지",
} as const;

export type Topic = keyof typeof TOPICS;
export const isTopic = (value: string): value is Topic => Object.hasOwn(TOPICS, value);
export const TOPIC_KEYS = Object.keys(TOPICS) as Topic[];

/** 홈의 첫 화면과 빈 게시판 은하의 가운데에 두는 이슈. 없으면 가장 새 이슈를 둔다. */
export const LEAD_ISSUE = "chief-justice-impeachment";
