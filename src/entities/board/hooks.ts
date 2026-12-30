"use client";
import useSWR, { mutate } from "swr";
import { getJson } from "@/shared/api";
import type { Graph, GraphSize, Group, MyBoard, PostPage, Sort, Thread } from "./model";

/*
 * 게시판의 화면 상태. 서버 화면이 준 값으로 먼저 그리고, 화면을 열 때 한 번 API로 확인한다.
 * API는 서버의 캐시에서 답하므로 글이 바뀌지 않았으면 DB를 읽지 않는다. 공감이나 댓글 뒤에는 그 값만 다시 받아
 * 바뀐 곳만 다시 그린다. 주기적으로나 탭으로 돌아올 때 되묻지 않는다.
 */
const quiet = { revalidateOnFocus: false, revalidateOnReconnect: false, shouldRetryOnError: false } as const;
const pageKey = (sort: Sort, tag: string, page: number) => `/api/board/posts?sort=${sort}&tag=${encodeURIComponent(tag)}&page=${page}`;
const threadKey = (id: string) => `/api/board/posts/${id}`;
const myKey = (post?: string) => `/api/board/me${post ? `?post=${post}` : ""}`;

type Listed = PostPage & { key?: string };
const getPage = async (key: string): Promise<Listed> => ({ ...(await getJson<PostPage>(key)), key });
/** 글 목록의 한 쪽. rendered는 서버 화면이 준 최신순 첫 쪽이다. 쪽이나 순서, 태그를 바꾸는 동안에는 앞의 목록을 그대로 둔다. */
export function usePosts(sort: Sort, tag: string, page: number, rendered: PostPage) {
  const key = pageKey(sort, tag, page);
  const first = key === pageKey("new", "", 1);
  const { data, error } = useSWR<Listed>(key, getPage, { ...quiet, fallbackData: first ? rendered : undefined, revalidateOnMount: true, keepPreviousData: true });
  /** 지금 주소에 맞는 목록인지. 아니면 앞의 목록이다. */
  const current = Boolean(data) && (data!.key === key || (first && data === rendered));
  const failed = Boolean(error) && !current;
  return {
    list: failed ? undefined : data, current, failed,
    loading: !data && !failed,
    /** 새 목록을 받는 동안이다. 앞의 목록을 흐리게 둔다. */
    stale: Boolean(data) && !current && !failed,
  };
}

/** 글 하나와 댓글. 서버 화면의 값과 다시 받은 값 가운데 더 새것을 쓴다. gone은 그사이 지워진 글이다. */
export function useThread(id: string, rendered: Thread) {
  const { data, error } = useSWR<Thread>(threadKey(id), getJson, { ...quiet, fallbackData: rendered, revalidateOnMount: true });
  return { thread: data && data.read >= rendered.read ? data : rendered, gone: (error as Error | undefined)?.message === "404" };
}
/** 목록 자리에서 여는 글. 서버 화면이 준 값이 없어 한 번 받는다. 이미 받은 글은 바로 보여 주고 확인만 한다. */
export function useOpenedThread(id: string) {
  const { data, error } = useSWR<Thread>(threadKey(id), getJson, quiet);
  return { thread: data, gone: (error as Error | undefined)?.message === "404", failed: Boolean(error) && !data };
}
/** 공감, 댓글, 고치기 뒤에 그 글만 다시 받는다. 실패하면 전 값이 남는다. */
export const refreshThread = (id: string) => mutate(threadKey(id)).catch(() => {});
/** 서버의 답을 기다리지 않고 먼저 그린다. */
export const patchThread = (id: string, change: (thread: Thread) => Thread) =>
  mutate<Thread>(threadKey(id), (now) => (now ? change(now) : now), { revalidate: false });

/** 내가 숨긴 글과 이 글에서의 내 상태. 로그인했을 때만 받는다. undefined는 아직 모르는 상태다. */
export function useMyBoard(signedIn: boolean, post?: string) {
  const { data } = useSWR<MyBoard | null>(signedIn ? myKey(post) : null, getJson, quiet);
  return signedIn ? data ?? undefined : null;
}
export const patchMyBoard = (post: string | undefined, change: (mine: MyBoard) => MyBoard) =>
  mutate<MyBoard | null>(myKey(post), (now) => (now ? change(now) : now), { revalidate: false });
export const refreshMyBoard = (post?: string) => mutate(myKey(post)).catch(() => {});

const graphKey = (size: GraphSize, tag: string) => `/api/board/graph?size=${size}&tag=${encodeURIComponent(tag)}`;
/**
 * 그래프에 띄울 글. size가 null이면(그래프를 접었거나 아직 화면 폭을 모를 때) 받지 않는다.
 * 태그를 바꾸는 동안에는 앞의 그래프를 그대로 둔다. 주기적으로 되묻지 않는다.
 */
export function useGraph(size: GraphSize | null, tag: string) {
  const { data, error, mutate: retry } = useSWR<Graph>(size ? graphKey(size, tag) : null, getJson, { ...quiet, keepPreviousData: true });
  return { graph: data, failed: Boolean(error) && !data, retry: () => void retry() };
}
/** 공감처럼 그래프의 크기가 달라지는 일을 한 뒤, 지금 받아 둔 그래프만 다시 받는다. */
export const refreshGraph = () => mutate((key) => typeof key === "string" && key.startsWith("/api/board/graph?")).catch(() => {});

const groupKey = (id: string) => `/api/board/groups/${id}`;
/** 합친 묶음 하나. gone은 풀렸거나 원글이 하나만 남은 묶음이다. */
export function useGroup(id: string) {
  const { data, error } = useSWR<Group>(groupKey(id), getJson, quiet);
  return { group: data, gone: (error as Error | undefined)?.message === "404", failed: Boolean(error) && !data };
}
export const refreshGroup = (id: string) => mutate(groupKey(id)).catch(() => {});
