import { safeNext } from "@/shared/lib/safe-next";
import type { Metadata } from "next";
import { survey } from "@/shared/api/index.server";
import { Narrow, TextLink } from "@/shared/ui";
import { LeaningSurvey } from "./leaning-survey";
import { surveyTitle } from "./sharing";

const images = [{ url: "/leaning/og.png", width: 1200, height: 630, alt: surveyTitle }];
export const metadata: Metadata = {
  title: "정치 성향 진단", description: "대한민국 정책 쟁점 30문항으로 안보, 외교, 경제, 교육 등 10개 분야의 좌우 성향을 알아보세요.",
  alternates: { canonical: "/leaning" }, openGraph: { url: "/leaning", title: surveyTitle, images },
  twitter: { card: "summary_large_image", title: surveyTitle, images },
};

export default async function Leaning({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const back = next ? safeNext(next) : undefined;
  return <Narrow data-survey>
    {back && <TextLink href={back} replace>← 원래 화면으로 돌아가기</TextLink>}
    <LeaningSurvey {...await survey()} back={back} />
  </Narrow>;
}
