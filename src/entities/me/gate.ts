"use client";
import { usePathname, useRouter } from "next/navigation";
import { useMe } from "./me";

/**
 * 가입(지역, 나이대·성별)을 마친 사람만 하는 일 앞에 둔다. 로그인 전이면 로그인으로, 가입 단계가 남았으면 가입 화면으로 보내고
 * 끝나면 지금 화면으로 돌아온다. pass는 지금 바로 해도 되는지, leave는 서버의 답을 보고 보냈는지를 돌려준다.
 */
export function useGate() {
  const { me } = useMe();
  const router = useRouter();
  const next = encodeURIComponent(usePathname());
  const login = () => router.push(`/login?next=${next}`);
  const welcome = () => router.push(`/welcome?next=${next}`);
  return {
    me,
    pass() {
      if (me === undefined) return false;
      if (me === null) return login(), false;
      if (!me.residence || !me.demographics) return welcome(), false;
      return true;
    },
    leave(result: { status: number; code?: string }) {
      if (result.status === 401) return login(), true;
      if (result.code === "residence" || result.code === "demographics") return welcome(), true;
      return false;
    },
  };
}
