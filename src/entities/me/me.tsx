"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Me } from "@/shared/api";

/** undefined는 확인 중, null은 로그인하지 않은 상태. */
type State = { me: Me | null | undefined; refresh: () => Promise<void> };
const Context = createContext<State>({ me: undefined, refresh: async () => {} });
export const useMe = () => useContext(Context);

export function MeProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>();
  const refresh = useCallback(async () => {
    if (!document.cookie.split("; ").includes("ms_in=1")) return setMe(null);
    const response = await fetch("/api/me").catch(() => null);
    setMe(response?.ok ? await response.json() : null);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return <Context value={{ me, refresh }}>{children}</Context>;
}
