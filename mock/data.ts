/**
 * 가상 자료. 이슈도 숫자도 모두 지어낸 것이고 실제 참여 결과가 아니에요.
 * 숫자는 이슈 주소로 정해지는 난수라서 다시 열어도 같고, 집단끼리 합이 맞지 않아요.
 */
import { DISTRICTS, SIDOS } from "@/entities/district/model";
import type { DatedResults, DistrictResult, GroupResult, Results, Share, TrendPoint } from "@/entities/issue/model";
import { FIELDS, PER_FIELD, SIDES } from "@/entities/leaning/model";
import { TOPICS } from "@/shared/config/topics";
import { AGE_BANDS, koreanDay } from "@/shared/lib/age";
import type { Issue, IssueSummary, Survey } from "./types";

const day = (text: string) => new Date(`${text}T09:00:00+09:00`);
const example = { is_example: true, status: "published" } as const;

const ISSUES: Issue[] = [
  {
    ...example, id: 1, slug: "library-all-night", topic: "education", short_title: "심야 도서관",
    question: "공공도서관을 밤새 열어야 할까요?",
    background: "화면을 확인하려고 지어낸 예시 이슈예요. 가상의 도시가 공공도서관 세 곳을 밤새 여는 방안을 검토한다고 가정했어요.",
    point_for: "늦게 퇴근하는 사람과 학생이 공부할 곳이 생겨요.",
    point_against: "야간 인건비와 안전 관리 비용이 늘어요.",
    sections: [{ title: "지금은 어떤가요?", body: "예시 속 도서관은 밤 10시에 문을 닫아요." }],
    sources: [{ title: "예시 출처", url: "https://example.com/library" }],
    published_at: day("2026-01-05"), updated_at: day("2026-01-12"),
  },
  {
    ...example, id: 2, slug: "cup-deposit", topic: "environment", short_title: "컵 보증금",
    question: "일회용 컵에 보증금을 붙여야 할까요?",
    background: "화면을 확인하려고 지어낸 예시 이슈예요. 배경만 있고 찬반 근거는 비워 둔 모습을 보여 줘요.",
    point_for: "", point_against: "", sections: [],
    sources: [{ title: "예시 출처", url: "https://example.com/cup" }],
    published_at: day("2026-01-03"), updated_at: day("2026-01-03"),
  },
  {
    ...example, id: 3, slug: "four-day-week", topic: "labor", short_title: "주 4일 시범",
    question: "공공기관부터 주 4일 근무를 시범 운영해야 할까요?",
    background: "화면을 확인하려고 지어낸 예시 이슈예요. 아직 아무도 참여하지 않은 모습을 보여 줘요.",
    point_for: "", point_against: "", sections: [], sources: [],
    published_at: day("2026-01-02"), updated_at: day("2026-01-02"),
  },
];
/** 참여자가 없는 모습을 보여 주는 이슈 */
const QUIET = "four-day-week";

/** 글자에서 시작해 늘 같은 순서로 나오는 수 */
function dice(seed: string) {
  let state = [...seed].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0) >>> 0, 7);
  return (min: number, max: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + (state >>> 8) % (max - min + 1);
  };
}

function build(slug: string): DatedResults {
  const empty = { at: Date.now(), n: null, share: null, sides: SIDES.map((side) => ({ side, share: null })), districts: {}, demographics: null };
  if (slug === QUIET) return empty;
  const roll = dice(slug);
  const middle = roll(40, 60);
  const share = (spread: number): Share => {
    const unsure = roll(5, 15);
    const yes = Math.max(5, Math.min(80, middle + roll(-spread, spread)));
    return { yes, no: 100 - yes - unsure, unsure };
  };
  // 열 칸에 한 칸쯤은 비공개 모습을 보여 준다.
  const group = (): GroupResult => (roll(0, 9) === 0 ? null : { ...share(15), n: roll(30, 600) });
  const overall = { n: roll(2000, 9000), share: share(0) };
  const districts: Record<string, DistrictResult> = {};
  for (const { code } of DISTRICTS) {
    if (roll(0, 11) > 0) districts[code] = { n: roll(30, 400), yes: share(20).yes, leaning: roll(0, 7) === 0 ? null : roll(-45, 45) };
  }
  const axes: Record<string, string[]> = { sido: SIDOS, side: [...SIDES], age: [...AGE_BANDS], gender: ["m", "f"] };
  const names = Object.keys(axes);
  const one: Record<string, GroupResult[]> = {};
  const two: Record<string, GroupResult[][]> = {};
  names.forEach((a, i) => {
    one[a] = axes[a].map(group);
    for (const b of names.slice(i + 1)) two[`${a}×${b}`] = axes[a].map(() => axes[b].map(group));
  });
  return {
    at: Date.now(), ...overall, districts,
    sides: SIDES.map((side, k) => ({ side, share: one.side[k] && { yes: one.side[k].yes, no: one.side[k].no, unsure: one.side[k].unsure } })),
    demographics: { ...overall, asOf: koreanDay(new Date()), axes, one, two },
  };
}

const built = new Map<string, DatedResults>();
export async function getResults(issue: Pick<Issue, "slug">): Promise<DatedResults> {
  if (!built.has(issue.slug)) built.set(issue.slug, build(issue.slug));
  return built.get(issue.slug)!;
}

/** 지난 30일 동안 조금씩 움직여 오늘 값에 닿는 가상 추이 */
export async function getTrend(issueId: number, { n, share }: Pick<Results, "n" | "share">): Promise<TrendPoint[]> {
  if (!n || !share) return [];
  const roll = dice(`trend-${issueId}`);
  return Array.from({ length: 30 }, (_, k) => {
    const left = 29 - k;
    const yes = share.yes + Math.round(left / 4) + (left ? roll(-1, 1) : 0);
    return {
      day: koreanDay(new Date(Date.now() - left * 86400000)),
      n: Math.max(100, Math.round((n * (k + 1)) / 30)),
      share: { yes, no: 100 - yes - share.unsure, unsure: share.unsure },
    };
  });
}

export const findIssue = (id: number) => ISSUES.find((issue) => issue.id === id);
export async function getIssue(slug: string) {
  return ISSUES.find((issue) => issue.slug === slug);
}
export async function issueTitles(): Promise<Omit<IssueSummary, "n" | "share">[]> {
  return ISSUES.map(({ id, slug, topic, short_title, question, is_example }) => ({ id, slug, topic, short_title, question, is_example }));
}
export async function listIssues(): Promise<IssueSummary[]> {
  return Promise.all((await issueTitles()).map(async (issue) => {
    const { n, share } = await getResults(issue);
    return { ...issue, n, share };
  }));
}
/** RSS와 사이트맵에는 예시를 싣지 않아요. 가상 이슈는 모두 예시라서 비어 있어요. */
const real = ISSUES.filter((issue) => !issue.is_example);
export async function feedIssues() {
  return real.map((issue) => ({ slug: issue.slug, question: issue.question, background: issue.background, published_at: issue.published_at ?? issue.updated_at }));
}
export async function sitemapIssues() {
  return real;
}

/** 실제 문항 대신 자리만 채운 30문항. 동의가 가리키는 쪽을 번갈아 둬요. */
export async function survey(): Promise<Survey> {
  const order = ["첫", "두", "세"];
  return {
    version: 1,
    questions: FIELDS.flatMap((field, f) => Array.from({ length: PER_FIELD }, (_, k) => ({
      pos: f * PER_FIELD + k + 1,
      field,
      text: `가상 문항이에요. ${TOPICS[field]} 분야의 ${order[k]} 번째 주장에 얼마나 동의하나요?`,
      direction: (f + k) % 2 ? 1 : -1,
      weight: 1,
    } as const))),
  };
}
