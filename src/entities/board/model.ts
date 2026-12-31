/** 이슈 게시판의 데이터 모양과 한도. 화면과 서버가 함께 쓴다. */
export const TITLE = { min: 5, max: 60 };
export const BODY = { min: 10, max: 5000 };
export const COMMENT = { min: 1, max: 1000 };
export const TAGS = { min: 1, max: 5 };
export const TAG = { min: 2, max: 20 };
export const PAGE_SIZE = 20;
/** 넘겨 볼 수 있는 마지막 쪽. 서버 캐시의 가짓수가 끝없이 늘지 않게 막는다. */
export const MAX_PAGE = 100;
/** 주소의 page. 1 이상의 정수 꼴이 아니면 1쪽으로 본다. */
export const readPage = (raw: string | null) => (raw && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1);
export const pageCount = (total: number) => Math.min(Math.max(Math.ceil(total / PAGE_SIZE), 1), MAX_PAGE);
/** 쪽 번호 줄에 놓을 번호. 지금 쪽을 가운데에 두고 다섯 개까지다. */
export function pageWindow(page: number, pages: number) {
  const first = Math.max(1, Math.min(page - 2, pages - 4));
  return Array.from({ length: Math.min(5, pages) }, (_, i) => first + i);
}
/** 공감이 이만큼 모이면 관리자가 찬반 이슈로 올릴지 검토한다. 저절로 올라가지는 않는다. */
export const ISSUE_LIKES = 10;
/** 한 글에 달 수 있는 댓글 수. 글 화면이 댓글을 한 번에 받기 때문에 둔다. */
export const COMMENTS_PER_POST = 1000;

/** 켰을 때만 글이나 댓글 옆에 보이는 의견. 번호는 이슈의 선택지와 같다. */
export type Stance = 1 | 2 | 3;
export const STANCES: Record<Stance, string> = { 1: "찬성", 2: "반대", 3: "잘 모르겠음" };
export const isStance = (value: unknown): value is Stance => value === 1 || value === 2 || value === 3;

export const REPORT_REASONS = {
  abuse: "욕설·혐오",
  privacy: "개인정보 노출",
  defamation: "명예훼손·특정인 비방",
  obscene: "음란물",
  spam: "광고·도배",
  other: "기타",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export const REPORT_KEYS = Object.keys(REPORT_REASONS) as ReportReason[];

export const SORTS = { new: "최신", hot: "인기" } as const;
export type Sort = keyof typeof SORTS;
export const isSort = (value: unknown): value is Sort => value === "new" || value === "hot";

export const isBoardId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{16}$/.test(value);

/**
 * 태그를 같은 모양으로 맞춘다. 앞뒤 공백과 #을 떼고, 사이 공백을 없애고, 소문자와 NFC로 바꾼다.
 * 글자, 숫자, 가운뎃점, 붙임표, 밑줄만 받고 2~20자가 아니면 null이다.
 */
export function normalizeTag(raw: string): string | null {
  const tag = raw.normalize("NFC").replace(/\s+/g, "").replace(/^#+/, "").toLowerCase().normalize("NFC");
  const length = [...tag].length;
  return length >= TAG.min && length <= TAG.max && /^[\p{L}\p{N}·_-]+$/u.test(tag) ? tag : null;
}

/** 글 안에서만 쓰는 이름. 0은 글쓴이, 나머지는 그 글에 처음 댓글을 단 차례다. */
export const aliasName = (who: number) => (who === 0 ? "글쓴이" : `익명 ${who}`);

export type RichMark = { type: string; attrs?: { href?: unknown } };
export type RichNode = { type: string; text?: string; marks?: RichMark[]; content?: RichNode[] };
export type RichDoc = { type: "doc"; content?: RichNode[] };

/**
 * 목록의 한 줄. 본문은 넣지 않는다.
 * 관리자가 비슷한 글을 합친 묶음이면 group이 원글 수다. 그때 id는 묶음의 번호, title은 함께 묻는 질문,
 * likes는 원글에 공감한 서로 다른 계정 수, at은 가장 새 원글의 시각이다.
 */
export type PostSummary = { id: string; title: string; tags: string[]; likes: number; comments: number; at: number; group?: number };
/** page는 실제로 준 쪽이다. 끝을 넘겨 물으면 마지막 쪽을 준다. total은 거른 조건에 맞는 모든 줄의 수다. */
export type PostPage = { posts: PostSummary[]; page: number; pages: number; total: number };
export type Post = PostSummary & { body: RichDoc; stance: Stance | null; edited: boolean };
export type Comment = {
  id: string;
  parent: string | null;
  /** ok가 아니면 내용과 이름을 내보내지 않는다. deleted는 답글이 남아 자리만 있는 댓글, hidden은 관리자가 가린 댓글이다. */
  state: "ok" | "deleted" | "hidden";
  who: number | null;
  body: string | null;
  stance: Stance | null;
  at: number;
  edited: boolean;
};
/** joined는 이 글이 들어간 묶음이다. 보이는 원글이 둘 이상일 때만 있다. issue는 이 글이나 함께 묶인 글에서 나온 공개 이슈의 주소다. */
export type Thread = { read: number } & ({ hidden: true } | { hidden: false; post: Post; comments: Comment[]; joined?: { id: string; question: string }; issue?: string });

/** 그래프에 띄우는 글 수. 전부가 아니라 최근 글과 공감 많은 글을 섞어 고른다. */
export const GRAPH_SIZES = { wide: 120, phone: 40 } as const;
export type GraphSize = keyof typeof GRAPH_SIZES;
export const isGraphSize = (value: unknown): value is GraphSize => value === "wide" || value === "phone";
/** 색을 주는 태그 수. 많이 쓰인 태그부터 이만큼만 색을 주고 나머지는 중립색이다. */
export const COLORED_TAGS = 4;
/** 그래프의 점 하나. 글 하나이거나 합친 묶음 하나다. posts는 묶음의 원글 번호다. 본문, 시각, 찬반은 넣지 않는다.
 * issue는 이 글이나 묶음이 올라가 된 공개 이슈의 주소다. 은하는 제 별 대신 그 이슈의 별로 그린다. */
export type GraphNode = { id: string; title: string; tags: string[]; likes: number; posts?: string[]; issue?: string };
/** 은하에 함께 띄우는 공개 이슈 수와, 글 목록 위에 고정하는 수. 은하는 새 이슈가 먼저 있던 이슈를 밀어내지 않게 넉넉히 둔다. */
export const GRAPH_ISSUES = 12, PINNED_ISSUES = 3;
/**
 * 뜻이 가까운 쌍. 서버가 벡터로 계산해 [자리, 자리, 코사인]만 준다. 벡터 자체는 내보내지 않는다.
 * 자리는 nodes 뒤에 issues(벡터가 있는 공개 이슈의 주소)를 이은 순서다. plain은 벡터가 없는 nodes의 자리이고, 그 점은 태그와 제목의 글자로 견준다.
 */
export type Near = { issues: string[]; plain: number[]; pairs: [number, number, number][] };
/** near가 없으면(키 없음, 시험판) 모든 점을 태그와 제목의 글자로 견준다. */
export type Graph = { nodes: GraphNode[]; colored: string[]; read: number; near?: Near };
/** 합친 묶음. 공감은 원글에 공감한 서로 다른 계정 수이고, 공감은 원글에서만 누른다. */
export type Group = { id: string; question: string; likes: number; posts: string[]; read: number; issue?: string };

/** 로그인한 사람에게만 주는 내 상태. 다른 사람의 응답에는 들어가지 않는다. */
export type MyBoard = {
  hiddenPosts: string[];
  post: null | {
    mine: boolean;
    liked: boolean;
    reported: boolean;
    comments: { mine: string[]; reported: string[]; hidden: string[] };
  };
};
export type PostInput = { title: string; body: RichDoc; tags: string[]; stance: Stance | null };
