/** 화면과 서버가 주고받는 자료의 모양. 운영 서버도 같은 모양으로 답해요. */
import type { Choice, Share } from "@/entities/issue/model";
import type { Band, FieldScores, Question, Side } from "@/entities/leaning/model";
import type { Topic } from "@/shared/config/topics";
import type { AgeBand, Gender } from "@/shared/lib/age";

export type Issue = {
  id: number;
  slug: string;
  topic: Topic;
  short_title: string;
  question: string;
  background: string;
  point_for: string;
  point_against: string;
  sections: { title: string; body: string }[];
  sources: { title: string; url: string }[];
  is_example: boolean;
  status: "draft" | "published";
  published_at: Date | null;
  updated_at: Date;
};
export type IssueSummary = Pick<Issue, "id" | "slug" | "topic" | "short_title" | "question" | "is_example"> & {
  n: number | null;
  share: Share | null;
};
export type Me = {
  demographics: { band: AgeBand; gender: Gender } | null;
  admin: boolean;
  /** 여러 계정으로 보여 의견이 결과에서 빠진 상태. 가상 실행에서는 늘 비어 있어요. */
  held: "auto" | "admin" | null;
  warned: boolean;
  appealed: boolean;
  provider: "kakao" | "demo";
  residence: { code: string; label: string } | null;
  self: Side | null;
  diagnosis: { version: number; band: Band; fields: FieldScores } | null;
  revisions: Record<number, number>;
  voices: Record<number, Choice>;
};
export type Survey = { version: number; questions: (Question & { pos: number; field: Topic })[] };
