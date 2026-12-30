/**
 * 가상 API. 화면을 눌러 볼 수 있을 만큼만 흉내 내요.
 * 운영 서버가 하는 요청 제한, 결과 숨김, 위조 요청 방지는 없으니 이대로 배포하면 안 돼요.
 */
import "server-only";
import { districtLabel, findDistrict } from "@/entities/district/model";
import { scoreAnswers, SIDES } from "@/entities/leaning/model";
import { HAS_DEMO_LOGIN } from "@/shared/config/env";
import { ageOn, bandOf, birthDateProblem, koreanDay } from "@/shared/lib/age";
import { findIssue, getResults, survey } from "./data";
import { change, fail, ok } from "./http";
import { accountOf, currentUser, signIn, signOut, type Account } from "./session";
import type { Me } from "./types";

export * from "./board-api";

const STALE = "화면이 오래됐어요. 새로고침하고 다시 시도해 주세요.";

export async function demoLogin() {
  if (!HAS_DEMO_LOGIN) return fail(404, "찾을 수 없어요.");
  await signIn();
  return ok();
}

export async function logout() {
  await signOut();
  return ok();
}

export async function leave() {
  await signOut();
  return ok({ next: "/" });
}

export async function me() {
  const user = await currentUser();
  const account = user && accountOf(user.id);
  const district = account?.district && findDistrict(account.district);
  const { district: _, ...rest } = account ?? {};
  const body: Me | null = account
    ? { ...(rest as Omit<Account, "district">), admin: false, held: null, warned: false, appealed: false, provider: "demo", residence: district ? { code: district.code, label: districtLabel(district) } : null }
    : null;
  return Response.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

export function residence(request: Request) {
  return change(request, false, (account, body) => {
    if (typeof body.district !== "string" || !findDistrict(body.district)) return fail(400, "사는 동네를 골라 주세요.");
    if (body.truthful !== true || body.adult !== true || body.consent !== true) return fail(400, "세 가지를 모두 확인해 주세요.");
    account.district = body.district;
    return ok();
  });
}

export function voice(request: Request) {
  return change(request, true, (account, { issue, choice, baseRevision }) => {
    if (!account.demographics) return fail(409, "나이대와 성별을 먼저 알려 주세요.", "demographics");
    if (typeof issue !== "number" || !findIssue(issue) || (choice !== 1 && choice !== 2 && choice !== 3)) return fail(400, STALE);
    const revision = account.revisions[issue] ?? 0;
    if (account.voices[issue] === choice) return ok({ revision, held: false });
    if (baseRevision !== revision) return fail(409, "다른 화면에서 의견이 바뀌었어요. 다시 골라 주세요.", "revision");
    account.voices[issue] = choice;
    account.revisions[issue] = revision + 1;
    return ok({ revision: revision + 1, held: false });
  });
}

/** 목소리를 낸 뒤 화면이 다시 받는 결과. 가상 결과는 내 의견으로 바뀌지 않아 같은 값을 줘요. */
export async function results(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const issue = findIssue(Number((await params).id));
  if (!(await currentUser())) return fail(401, "로그인이 필요해요.");
  if (!issue) return fail(404, "이슈를 찾을 수 없어요.");
  return Response.json({ ...(await getResults(issue)), at: Date.now() }, { headers: { "Cache-Control": "private, no-store" } });
}

/** 결과에서 빠진 사람의 확인 요청. 가상 실행에는 그런 계정이 없어 받기만 해요. */
export function appeal(request: Request) {
  return change(request, false, () => ok());
}

export async function readSurvey() {
  return Response.json(await survey());
}

export function saveLeaning(request: Request) {
  return change(request, true, async (account, body) => {
    if (body.consent !== true) return fail(400, "성향 정보 저장에 동의해야 저장할 수 있어요.");
    if (body.method === "self") {
      const side = SIDES.find((name) => name === body.side);
      if (!side) return fail(400, STALE);
      account.self = side;
      return ok();
    }
    const { version, questions } = await survey();
    if (body.method !== "diagnosis" || !Array.isArray(body.answers) || body.answers.length !== questions.length) return fail(400, STALE);
    if (body.version !== version) return fail(409, "문항이 바뀌었어요. 새로고침하고 다시 진단해 주세요.");
    const answers = body.answers.map((answer) => ([-2, -1, 0, 1, 2] as const).find((value) => value === answer) ?? null);
    const { band, fields } = scoreAnswers(answers, questions, version);
    if (!band) return fail(400, "답변이 부족해요. 일곱 분야 이상에서 두 문항씩 답해 주세요.");
    account.diagnosis = { version, band, fields };
    return ok();
  });
}

export function clearLeaning(request: Request) {
  return change(request, true, (account) => {
    account.self = null;
    account.diagnosis = null;
    return ok();
  });
}

export function saveDemographics(request: Request) {
  return change(request, true, (account, { birthDate, gender, consent }) => {
    const today = koreanDay(new Date());
    const problem = typeof birthDate === "string" ? birthDateProblem(birthDate, today) : "생년월일을 확인해 주세요.";
    if (problem) return fail(400, problem);
    if (gender !== "m" && gender !== "f") return fail(400, "성별을 골라 주세요.");
    if (consent !== true) return fail(400, "생년월일과 성별 저장에 동의해 주세요.");
    account.demographics = { band: bandOf(ageOn(birthDate as string, today)), gender };
    return ok();
  });
}

export function clearDemographics(request: Request) {
  return change(request, true, (account) => {
    account.demographics = null;
    return ok();
  });
}
