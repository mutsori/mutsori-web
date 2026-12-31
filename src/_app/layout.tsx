import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "@fontsource/ibm-plex-sans-kr/400.css";
import "@fontsource/ibm-plex-sans-kr/500.css";
import "@fontsource/ibm-plex-sans-kr/700.css";
import "./globals.css";
import { configureServerStyles, stylisPluginRSC } from "styled-components";
import { Analytics } from "./analytics";
import { Disclaimer } from "./disclaimer";
import { Registry } from "./registry";
import { DemoBar, Footer, PageColumn, Shell, Skip } from "./shell";
import { waitForResult } from "@/entities/leaning";
import { KeptVoices } from "@/features/voice";
import { Toaster } from "@/shared/ui";
import { MobileHeader, Sidebar, type NavIssue } from "@/widgets/navigation";
import { FEED, GA_ID, IS_DEMO, SEARCHABLE, SITE_NAME, SITE_URL } from "@/shared/config";
import { issueTitles } from "@/shared/api/index.server";

// 서버 컴포넌트의 스타일은 요소 바로 앞 <style>로 나간다. 그 태그가 :first-child나 + 선택자를 어긋나게 하지 않도록 한다.
configureServerStyles({ stylisPlugins: [stylisPluginRSC] });

const description = "정치 현안마다 찬성, 반대, 잘 모르겠음으로 목소리를 내고 지역과 성향별 결과를 지도로 볼 수 있어요.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | 이슈마다 내는 우리 목소리`, template: `%s | ${SITE_NAME}` },
  description,
  openGraph: { siteName: SITE_NAME, locale: "ko_KR", type: "website", description },
  twitter: { card: "summary_large_image" },
  robots: SEARCHABLE ? { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } : { index: false, follow: false },
  alternates: { types: FEED },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NAVER_SITE_VERIFICATION ? { "naver-site-verification": process.env.NAVER_SITE_VERIFICATION } : undefined,
  },
};
const light = "#ffffff";
const dark = "#14171d";
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: light },
    { media: "(prefers-color-scheme: dark)", color: dark },
  ],
};

// 저장한 모드를 첫 페인트 전에 적용한다. 진단 화면은 남긴 결과를 읽기 전까지 첫 화면을 가린다(waitForResult). 시스템 모드에서는 CSS가 OS를 따라간다.
const appearance = `(() => {
  const root = document.documentElement;
  try {
    if (localStorage.getItem("mutsori-sidebar") === "closed") root.dataset.sidebar = "closed";
    if (localStorage.getItem("mutsori-galaxy") === "closed") root.dataset.galaxy = "closed";
    const saved = localStorage.getItem("mutsori-theme");
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch {}
  // Next가 라우트마다 갱신하는 meta는 그대로 두고 사용자 선택만 우선한다.
  const override = document.createElement("meta");
  override.name = "theme-color";
  function sync() {
    const mode = root.dataset.theme;
    if (mode !== "light" && mode !== "dark") return override.remove();
    override.content = mode === "dark" ? "${dark}" : "${light}";
    document.head.prepend(override);
  }
  sync();
  window.addEventListener("appearance", sync);
})();`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const issues: NavIssue[] = await issueTitles();
  return (
    <html lang="ko" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: appearance + waitForResult }} />
        <Registry>
          <Skip href="#main">본문으로 건너뛰기</Skip>
          {IS_DEMO && <DemoBar>시험판의 성향과 의견 수치는 가상이에요.</DemoBar>}
          <MobileHeader issues={issues} />
          <Shell data-banner={IS_DEMO || undefined}>
            <Sidebar issues={issues} />
            <PageColumn>
              <main id="main">{children}</main>
              <Footer>
                <div>
                  <Disclaimer />
                  <Link href="/about">뭇소리 소개</Link>
                  <Link href="/privacy">개인정보 처리 안내</Link>
                </div>
              </Footer>
            </PageColumn>
          </Shell>
          <Toaster />
          <KeptVoices />
        </Registry>
        {GA_ID && <Analytics id={GA_ID} />}
      </body>
    </html>
  );
}
