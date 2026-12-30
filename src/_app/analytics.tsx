"use client";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect } from "react";

/** 방문 통계에 넣는 공개 화면. 로그인, 프로필, 거주지, 성향 진단, 관리 화면은 보내지 않는다. */
const PUBLIC = /^\/($|about$|privacy$|issues($|\/)|topics\/)/;

/** 방문한 화면 주소만 보낸다. 고른 의견, 성향, 계정 정보는 어떤 이벤트에도 넣지 않는다. */
export function Analytics({ id }: { id: string }) {
  const path = usePathname();
  useEffect(() => {
    const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    // 구글 태그가 스스로 보내는 스크롤 같은 이벤트까지 이 화면에서 멈춘다.
    w[`ga-disable-${id}`] = !PUBLIC.test(path);
    if (!w.gtag) {
      const queue = (w.dataLayer ??= []);
      // 구글 태그는 배열이 아니라 arguments 객체만 명령으로 읽는다.
      w.gtag = function () { queue.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    }
    if (!PUBLIC.test(path)) return;
    // 제목이 바뀐 뒤에 보내고, 주소에서 물음표 뒤는 뺀다.
    const timer = setTimeout(() => {
      const page = { page_location: location.origin + path, page_title: document.title };
      w.gtag!("set", page);
      w.gtag!("event", "page_view", page);
    }, 100);
    return () => clearTimeout(timer);
  }, [id, path]);
  if (path === "/leaning" || path.startsWith("/leaning/")) return null;
  return <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />;
}
