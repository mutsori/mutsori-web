import "server-only";
import { randomBytes } from "node:crypto";
import { BODY, COMMENT, isGraphSize, isSort, isStance, normalizeTag, readPage, REPORT_KEYS, TAGS, TITLE, type PostPage, type RichDoc, type Stance } from "@/entities/board/model";
import { plainText, readDoc } from "@/shared/lib/rich-text";
import { boardOf, findComment, getGraph, getThread, listPosts, marksOf, popularTags, posts } from "./board";
import { change, fail, ok, type Body } from "./http";
import { currentUser, type Account } from "./session";

type Context = { params: Promise<{ id: string }> };
const NO_POST = "글을 찾을 수 없어요.";
const NO_COMMENT = "댓글을 찾을 수 없어요.";
const newId = () => randomBytes(12).toString("base64url");
const reply = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "private, no-store" } });
const between = (text: string, { min, max }: { min: number; max: number }) => [...text].length >= min && [...text].length <= max;
/** 주소의 태그. 태그로 쓸 수 없는 글자면 null이다. */
const tagOf = (params: URLSearchParams) => (params.get("tag") ? normalizeTag(params.get("tag")!) : "");

/** 쓰기, 공감, 신고는 지역과 나이대·성별까지 넣은 계정만 한다. */
const joined = (request: Request, run: (body: Body, user: string) => Response | Promise<Response>) =>
  change(request, true, (account: Account, body, user) => (account.demographics ? run(body, user) : fail(409, "나이대와 성별을 먼저 알려 주세요.", "demographics")));

function readPost({ title, body, tags, stance }: Body): string | { title: string; body: RichDoc; tags: string[]; stance: Stance | null } {
  const name = typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
  if (!between(name, TITLE)) return `제목은 ${TITLE.min}~${TITLE.max}자로 써 주세요.`;
  const doc = readDoc(body);
  if (!doc) return "본문에 쓸 수 없는 서식이나 링크가 있어요.";
  if (!between(plainText(doc), BODY)) return `본문은 ${BODY.min}~${BODY.max.toLocaleString("ko-KR")}자로 써 주세요.`;
  const names = [...new Set((Array.isArray(tags) ? tags : []).map((tag) => (typeof tag === "string" ? normalizeTag(tag) : null)))];
  if (names.length < TAGS.min || names.length > TAGS.max || names.includes(null)) return `태그는 글자와 숫자로 ${TAGS.min}~${TAGS.max}개를 달아 주세요.`;
  return { title: name, body: doc.toJSON() as RichDoc, tags: names as string[], stance: isStance(stance) ? stance : null };
}
function readComment({ body, stance }: Body) {
  const text = typeof body === "string" ? body.replace(/\r\n?/g, "\n").trim() : "";
  return between(text, COMMENT) ? { body: text, stance: isStance(stance) ? stance : null } : null;
}
const COMMENT_LENGTH = `댓글은 ${COMMENT.min}~${COMMENT.max.toLocaleString("ko-KR")}자로 써 주세요.`;

export async function postList(request: Request) {
  const params = new URL(request.url).searchParams;
  const sort = params.get("sort"), tag = tagOf(params);
  if (tag === null) return reply({ posts: [], page: 1, pages: 1, total: 0 } satisfies PostPage);
  return reply(await listPosts(isSort(sort) ? sort : "new", tag, readPage(params.get("page"))));
}
export const tagList = async () => reply(await popularTags());
export async function postGraph(request: Request) {
  const params = new URL(request.url).searchParams;
  const size = params.get("size"), tag = tagOf(params);
  if (tag === null) return reply({ nodes: [], colored: [], read: Date.now() });
  return reply(await getGraph(isGraphSize(size) ? size : "wide", tag));
}
/** 비슷한 글 합치기는 관리자 기능이라 가상 실행에는 묶음이 없어요. */
export const postGroup = async () => fail(404, "묶음을 찾을 수 없어요.");
export async function postThread(_: Request, { params }: Context) {
  const thread = await getThread((await params).id);
  return thread ? reply(thread) : fail(404, NO_POST);
}
export async function myBoard(request: Request) {
  const user = await currentUser();
  return reply(user ? boardOf(user.id, new URL(request.url).searchParams.get("post")) : null);
}

export function writePost(request: Request) {
  return joined(request, (body, user) => {
    const post = readPost(body);
    if (typeof post === "string") return fail(400, post);
    const id = newId();
    posts.set(id, { ...post, id, user, at: Date.now(), edited: false, likes: new Set(), comments: [] });
    return Response.json({ id });
  });
}
export async function editPost(request: Request, { params }: Context) {
  const { id } = await params;
  return joined(request, (body, user) => {
    const old = posts.get(id);
    if (old?.user !== user) return fail(404, NO_POST);
    const post = readPost(body);
    if (typeof post === "string") return fail(400, post);
    posts.set(id, { ...old, ...post, edited: true });
    return ok();
  });
}
export async function removePost(request: Request, { params }: Context) {
  const { id } = await params;
  return change(request, false, (_, __, user) => {
    if (posts.get(id)?.user !== user) return fail(404, NO_POST);
    posts.delete(id);
    return ok();
  });
}
export async function likePost(request: Request, { params }: Context) {
  const { id } = await params;
  return joined(request, ({ on }, user) => {
    const post = posts.get(id);
    if (!post) return fail(404, NO_POST);
    if (on === true) post.likes.add(user);
    else post.likes.delete(user);
    return Response.json({ liked: on === true, likes: post.likes.size });
  });
}

export async function writeComment(request: Request, { params }: Context) {
  const { id } = await params;
  return joined(request, (body, user) => {
    const post = posts.get(id);
    if (!post) return fail(404, NO_POST);
    const comment = readComment(body);
    if (!comment) return fail(400, COMMENT_LENGTH);
    const parent = typeof body.parent === "string" ? body.parent : null;
    if (parent && !post.comments.some((one) => one.id === parent && one.parent === null && one.body !== null)) return fail(409, "답글을 달 수 없는 댓글이에요.");
    const made = { ...comment, id: newId(), parent, user, at: Date.now(), edited: false };
    post.comments.push(made);
    return Response.json({ id: made.id });
  });
}
export async function editComment(request: Request, { params }: Context) {
  const { id } = await params;
  return joined(request, (body, user) => {
    const found = findComment(id);
    if (found?.comment.user !== user) return fail(404, NO_COMMENT);
    const comment = readComment(body);
    if (!comment) return fail(400, COMMENT_LENGTH);
    Object.assign(found.comment, comment, { edited: true });
    return ok();
  });
}
export async function removeComment(request: Request, { params }: Context) {
  const { id } = await params;
  return change(request, false, (_, __, user) => {
    const found = findComment(id);
    if (found?.comment.user !== user) return fail(404, NO_COMMENT);
    found.comment.body = null;
    return ok();
  });
}

/** 신고를 받으면 내가 신고했다는 표시만 남겨요. */
export function reportItem(request: Request) {
  return joined(request, ({ id, reason }, user) => {
    if (typeof id !== "string" || !(posts.has(id) || findComment(id))) return fail(404, NO_POST);
    if (!REPORT_KEYS.some((key) => key === reason)) return fail(400, "신고하는 까닭을 골라 주세요.");
    marksOf(user).reported.add(id);
    return ok();
  });
}
export function hideItem(request: Request) {
  return change(request, false, (_, { kind, id, on }, user) => {
    if (typeof id !== "string" || !(posts.has(id) || findComment(id))) return fail(404, NO_POST);
    const marks = marksOf(user)[kind === "comment" ? "hiddenComments" : "hiddenPosts"];
    if (on === true) marks.add(id);
    else marks.delete(id);
    return ok();
  });
}
export function showHidden(request: Request) {
  return change(request, false, (_, __, user) => {
    marksOf(user).hiddenPosts.clear();
    return ok();
  });
}
