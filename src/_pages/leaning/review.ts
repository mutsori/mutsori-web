import type { Answer, FieldScores, Question } from "@/entities/leaning";
import type { Topic } from "@/shared/config";

export function skipped(answers: Answer[], questions: (Question & { field: Topic })[], fields: FieldScores) {
  return questions.flatMap(({ field }, i) => fields[field] === null && answers[i] === null ? [i] : []);
}

const terms = [
  ["보완수사", "이미 조사한 사건에서 부족한 부분을 더 조사하는 일이에요."],
  ["국가보안법", "국가의 안전을 위태롭게 하는 활동을 규제하려고 만든 법이에요."],
  ["사드", "날아오는 탄도미사일을 높은 고도에서 요격하는 방어 체계예요."],
  ["인도적 지원", "사람의 생명과 건강을 지키기 위해 식량이나 의약품 등을 지원하는 일이에요."],
  ["법인세", "회사 같은 법인이 얻은 소득에 매기는 세금이에요."],
  ["상속세", "사망한 사람에게서 물려받는 재산에 매기는 세금이에요."],
  ["보유세", "집이나 땅을 가지고 있는 동안 내는 재산세와 종합부동산세 등을 말해요."],
  ["손해배상", "다른 사람에게 입힌 피해를 돈 등으로 갚는 일이에요."],
  ["공공의대", "공공의료 분야에서 일할 의사를 양성하기 위한 의과대학이에요."],
  ["자사고와 특목고", "자사고는 학교 운영에 자율성을 둔 사립고이고, 특목고는 과학이나 외국어 등 특정 분야에 집중하는 고등학교예요."],
  ["포괄적 차별금지법", "성별, 장애, 나이 등 여러 사유에 따른 차별을 하나의 법에서 다루자는 법안이에요."],
  ["신재생에너지", "수소 같은 신에너지와 햇빛, 바람 같은 재생에너지를 함께 부르는 말이에요."],
  ["4대강에 설치한 보", "한강, 낙동강, 금강, 영산강에 물을 가두거나 수위를 조절하려고 만든 구조물이에요."],
] as const;
export const glossary = (text: string) => terms.find(([term]) => text.includes(term));
