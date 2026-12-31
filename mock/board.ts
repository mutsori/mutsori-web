/** 가상 게시판. 글과 댓글은 모두 지어낸 것이고, 새로 쓴 것은 서버를 끄면 사라져요. */
import "server-only";
import { COLORED_TAGS, GRAPH_SIZES, PAGE_SIZE, pageCount, type Comment, type Graph, type GraphSize, type MyBoard, type PostPage, type PostSummary, type RichDoc, type Sort, type Stance, type Thread } from "@/entities/board/model";

export type StoredComment = { id: string; parent: string | null; user: string; body: string | null; stance: Stance | null; at: number; edited: boolean };
export type StoredPost = { id: string; user: string; title: string; body: RichDoc; tags: string[]; stance: Stance | null; at: number; edited: boolean; likes: Set<string>; comments: StoredComment[] };
type Marks = { hiddenPosts: Set<string>; hiddenComments: Set<string>; reported: Set<string> };

const SEEDS: [title: string, ...tags: string[]][] = [
  ["버스 막차를 한 시간 늦추면 어떨까요", "교통", "심야"],
  ["동네 도서관에 조용한 방이 더 필요해요", "도서관", "교육"],
  ["자전거 도로를 인도와 나눠 주세요", "교통", "안전"],
  ["학교 운동장을 주말에 열어 볼까요", "교육", "체육"],
  ["분리배출 요일을 하루 더 늘려 주세요", "환경", "생활"],
  ["공원 가로등을 더 밝게 바꾸면 좋겠어요", "안전", "공원"],
  ["밤에 여는 약국이 더 있으면 좋겠어요", "심야", "의료"],
  ["공원에 물 마시는 곳을 늘려 볼까요", "공원", "환경"],
];
const DAY = 86_400_000;
const paragraph = (text: string): RichDoc => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const seedId = (kind: string, k: number) => `${kind}${k}`.padEnd(16, "0");

/** 쪽을 넘겨 볼 수 있게 스물네 개를 만든다. */
function seeds(): StoredPost[] {
  const now = Date.now();
  return Array.from({ length: 24 }, (_, k) => {
    const [title, ...tags] = SEEDS[k % SEEDS.length];
    const round = Math.floor(k / SEEDS.length);
    const at = now - (k + 1) * DAY / 3;
    const comment = (n: number, user: string, body: string, parent: string | null = null): StoredComment =>
      ({ id: seedId("example-reply", k * 10 + n), parent, user, body, stance: null, at: at + n * 600_000, edited: false });
    return {
      id: seedId("example-post", k + 100), user: "example-writer", title: round ? `${title} (${round + 1})` : title, tags,
      body: paragraph("화면을 확인하려고 지어낸 예시 글이에요. 실제로 누가 쓴 글이 아니에요."),
      stance: k % 6 === 0 ? 1 : null, at, edited: false,
      likes: new Set(Array.from({ length: (k * 7) % 13 }, (_, n) => `example-${n}`)),
      comments: k % 3 ? [] : [
        comment(1, "example-1", "지어낸 예시 댓글이에요."),
        comment(2, "example-writer", "글쓴이가 단 예시 답글이에요.", seedId("example-reply", k * 10 + 1)),
      ],
    };
  });
}

// 개발 서버가 파일을 다시 읽어도 쓴 글이 남게 전역에 둔다.
const shelf = globalThis as { mutsoriBoard?: { posts: Map<string, StoredPost>; marks: Map<string, Marks> } };
const board = (shelf.mutsoriBoard ??= { posts: new Map(seeds().map((post) => [post.id, post])), marks: new Map() });
export const posts = board.posts;
export function marksOf(user: string) {
  let marks = board.marks.get(user);
  if (!marks) board.marks.set(user, (marks = { hiddenPosts: new Set(), hiddenComments: new Set(), reported: new Set() }));
  return marks;
}
export const findComment = (id: string) => {
  for (const post of posts.values()) {
    const comment = post.comments.find((one) => one.id === id && one.body !== null);
    if (comment) return { post, comment };
  }
};

const brief = ({ id, title, tags, likes, comments, at }: StoredPost): PostSummary =>
  ({ id, title, tags, at, likes: likes.size, comments: comments.filter((one) => one.body !== null).length });
const newest = (tag: string) => [...posts.values()].filter((post) => !tag || post.tags.includes(tag)).sort((a, b) => b.at - a.at);

export async function listPosts(sort: Sort = "new", tag = "", page = 1): Promise<PostPage> {
  const all = newest(tag);
  if (sort === "hot") all.sort((a, b) => b.likes.size - a.likes.size);
  const pages = pageCount(all.length), at = Math.min(page, pages);
  return { posts: all.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE).map(brief), page: at, pages, total: all.length };
}

export async function popularTags(limit = 20): Promise<string[]> {
  const count = new Map<string, number>();
  for (const post of posts.values()) for (const tag of post.tags) count.set(tag, (count.get(tag) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([tag]) => tag);
}

/** 가상 실행에는 글의 벡터가 없어 뜻이 가까운 쌍(near)을 주지 않아요. 화면은 태그와 제목의 글자로 자리를 정하고 같은 태그끼리 이어요. */
export async function getGraph(size: GraphSize = "wide", tag = ""): Promise<Graph> {
  return {
    nodes: newest(tag).slice(0, GRAPH_SIZES[size]).map(({ id, title, tags, likes }) => ({ id, title, tags, likes: likes.size })),
    colored: await popularTags(COLORED_TAGS), read: Date.now(),
  };
}

export async function getThread(id: string): Promise<Thread | null> {
  const post = posts.get(id);
  if (!post) return null;
  // 글쓴이는 0, 나머지는 처음 댓글을 단 차례다.
  const people = [...new Set([post.user, ...post.comments.map((one) => one.user)])];
  const comments = post.comments
    // 지운 댓글은 답글이 있을 때만 자리를 남긴다.
    .filter((one) => one.body !== null || post.comments.some((reply) => reply.parent === one.id && reply.body !== null))
    .map(({ user, ...one }): Comment => one.body === null
      ? { ...one, state: "deleted", who: null, stance: null, edited: false }
      : { ...one, state: "ok", who: people.indexOf(user) });
  return { hidden: false, read: Date.now(), post: { ...brief(post), body: post.body, stance: post.stance, edited: post.edited }, comments };
}

export function boardOf(user: string, id: string | null): MyBoard {
  const { hiddenPosts, hiddenComments, reported } = marksOf(user);
  const post = id ? posts.get(id) : undefined;
  const pick = (test: (one: StoredComment) => boolean) => post!.comments.filter(test).map((one) => one.id);
  return {
    hiddenPosts: [...hiddenPosts],
    post: post ? {
      mine: post.user === user, liked: post.likes.has(user), reported: reported.has(post.id),
      comments: { mine: pick((one) => one.user === user && one.body !== null), reported: pick((one) => reported.has(one.id)), hidden: pick((one) => hiddenComments.has(one.id)) },
    } : null,
  };
}
