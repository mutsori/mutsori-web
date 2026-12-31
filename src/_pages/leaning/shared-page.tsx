import type { Metadata } from "next";
import { survey } from "@/shared/api/index.server";
import { SharedResult } from "./result-card";
import { resultPath, resultTitle, sharedBand, type ResultProps } from "./sharing";

export async function resultMetadata(props: ResultProps): Promise<Metadata> {
  const band = await sharedBand(props);
  const url = resultPath(band);
  const title = resultTitle(band);
  const description = "우리 둘은 같은 쪽일까요? 30문항으로 비교해 봐요.";
  const images = [{ url: url + "/og.png", width: 1200, height: 630, alt: title }];
  return {
    title, description, robots: { index: false, follow: false }, referrer: "no-referrer",
    openGraph: { url, title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export async function ResultPage(props: ResultProps) {
  const band = await sharedBand(props);
  // 분야별 성향은 주소의 # 뒤에만 있어 서버로 오지 않는다. 브라우저가 읽어 덧붙인다.
  return <SharedResult band={band} version={(await survey()).version} />;
}
