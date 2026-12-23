"use client";
import { useCallback, useSyncExternalStore } from "react";
import useSWR from "swr";
import type { Me } from "@/shared/api";
import { loadMe } from "./load";

const KEY = "/api/me";
/* 쿠키가 바뀌는 로그인, 로그아웃, 탈퇴는 모두 화면을 새로 열므로 지켜볼 것이 없다. */
const never = () => () => {};
const signedIn = () => document.cookie.split("; ").includes("ms_in=1");

/**
 * 내 정보. me가 undefined면 확인 중, null이면 로그인하지 않은 상태다.
 * 여러 곳에서 불러도 요청은 하나이고, 받은 값은 이 탭의 메모리에만 둔다. 개인 정보라 저장소에는 남기지 않는다.
 * 로그인 표시 쿠키가 없으면 요청하지 않는다. 서버와 첫 렌더는 쿠키를 모르므로 undefined로 맞춘다.
 * failed는 한 번도 받지 못한 채 실패한 때다. 받은 적이 있으면 실패해도 전 값을 그대로 쓴다.
 */
export function useMe() {
  const signed = useSyncExternalStore(never, signedIn, () => undefined);
  const { data, error, mutate } = useSWR<Me | null>(signed ? KEY : null, loadMe, {
    /* DB 전송량 한도가 있어 화면을 옮길 때마다 다시 받지 않고, 탭으로 돌아올 때만 1분에 한 번까지 확인한다. */
    revalidateIfStale: false,
    focusThrottleInterval: 60_000,
    errorRetryCount: 3,
  });
  const refresh = useCallback(async () => { await mutate().catch(() => {}); }, [mutate]);
  /** 서버가 돌려준 값으로 일부만 고친다. 그사이 받고 있던 옛 응답은 SWR이 버린다. */
  const patch = useCallback((change: (me: Me) => Me) => { void mutate((now) => now ? change(now) : now, { revalidate: false }); }, [mutate]);
  const me = signed === undefined ? undefined : signed ? data : null;
  return { me, refresh, patch, failed: me === undefined && Boolean(error) };
}
