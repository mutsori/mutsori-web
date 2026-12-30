import { TOPICS, type Topic } from "@/shared/config";

/** 스스로 고르거나 결과를 모을 때 쓰는 세 갈래. */
export const SIDES = ["left", "center", "right"] as const;
export type Side = (typeof SIDES)[number];
export const SIDE_NAMES: Record<Side, string> = { left: "좌", center: "중도", right: "우" };

/** 진단 결과와 선택한 공유 카드에 쓰는 다섯 단계. */
export const BANDS = ["left", "cleft", "center", "cright", "right"] as const;
export type Band = (typeof BANDS)[number];
export const BAND_NAMES: Record<Band, string> = {
  left: "좌파",
  cleft: "중도좌파",
  center: "중도",
  cright: "중도우파",
  right: "우파",
};

export type Question = {
  text: string;
  /** '동의'가 가리키는 쪽. -1 좌, 1 우. */
  direction: -1 | 1;
  /** 비슷한 문항에서 진보층과 보수층이 뚜렷이 갈린 조사가 있으면 1, 확인하지 못했거나 차이가 작으면 0.5. */
  weight: number;
};
export const PER_FIELD = 3;

/** 진단 문항의 분야 순서. 설문 원본의 분야 순서와 같아야 하고 테스트로 확인한다. */
export const FIELDS: readonly Topic[] = ["personnel", "security", "diplomacy", "economy", "housing", "labor", "welfare", "education", "society", "environment"];

export type Answer = -2 | -1 | 0 | 1 | 2 | null;
export const ANSWERS: readonly { label: string; value: Answer }[] = [
  { label: "매우 동의", value: 2 },
  { label: "동의", value: 1 },
  { label: "중간", value: 0 },
  { label: "반대", value: -1 },
  { label: "매우 반대", value: -2 },
  { label: "잘 모르겠음", value: null },
];

export const bandOf = (score: number): Band =>
  score <= -60 ? "left" : score <= -20 ? "cleft" : score < 20 ? "center" : score < 60 ? "cright" : "right";

export type FieldScores = Record<Topic, number | null>;
export const MIN_FIELDS = 7;

/** 점수는 -100(좌)~100(우). 분야마다 3문항 중 2개, 10분야 중 7개는 답해야 결과가 나온다. */
export function scoreAnswers(answers: readonly Answer[], questions: readonly Question[], version: number) {
  return scoring(version).score(answers, questions);
}

// 문항만 바뀐 버전은 기존 채점법을 공유한다. 경계가 달라지면 여기서 분기한다.
export function scoring(version: number) {
  if (!Number.isInteger(version) || version < 1) throw new Error("설문 버전 오류");
  return { score: scoreV1, bandOf };
}

function scoreV1(answers: readonly Answer[], questions: readonly Question[]) {
  const fields = {} as FieldScores;
  let [sum, weights, known] = [0, 0, 0];
  FIELDS.forEach((field, f) => {
    const answered = questions.slice(f * PER_FIELD, (f + 1) * PER_FIELD).flatMap((q, j) => {
      const answer = answers[f * PER_FIELD + j];
      return answer == null ? [] : [{ value: answer * q.direction, weight: q.weight }];
    });
    if (answered.length < 2) {
      fields[field] = null;
      return;
    }
    const weight = answered.reduce((a, q) => a + q.weight, 0);
    const score = (answered.reduce((a, q) => a + q.value * q.weight, 0) / weight) * 50;
    fields[field] = Math.round(score);
    // 근거가 뚜렷한 문항이 많은 분야가 전체 결과에 더 크게 반영된다.
    const share = weight / answered.length;
    sum += score * share;
    weights += share;
    known++;
  });
  const total = known < MIN_FIELDS ? null : Math.round(sum / weights);
  return { fields, total, band: total === null ? null : bandOf(total) };
}

/** 결과 글자에 입히는 좌우 색. 중도는 색을 입히지 않는다. */
export const hue = (band: Band | null) => (band === "left" || band === "cleft" ? "left" : band === "right" || band === "cright" ? "right" : undefined);

function subject(field: Topic) {
  const name = TOPICS[field];
  return name + ((name.charCodeAt(name.length - 1) - 0xac00) % 28 ? "은" : "는");
}

export function describeResult(band: Band | null, fields: FieldScores, version: number) {
  if (!band) return { title: "답변이 부족해요", detail: "일곱 분야 이상에서 두 문항씩 답하면 결과가 나와요." };

  const { bandOf } = scoring(version);
  const strongest: Partial<Record<"left" | "right", { field: Topic; score: number }>> = {};
  for (const field of FIELDS) {
    const score = fields[field];
    if (score == null) continue;
    const side = hue(bandOf(score));
    if (!side) continue;
    const previous = strongest[side];
    if (!previous || Math.abs(score) > Math.abs(previous.score)) strongest[side] = { field, score };
  }
  const { left, right } = strongest;
  const parts = [right, left].flatMap((item) =>
    item ? [`${subject(item.field)} ${BAND_NAMES[bandOf(item.score)]}에`] : []
  );
  return {
    title: `내 성향은 ${BAND_NAMES[band]}에 가까워요`,
    detail: parts.length ? `${parts.join(", ")} 더 가까워요.` : "결과가 나온 분야는 모두 중도에 가까워요.",
  };
}
