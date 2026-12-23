import type { Metadata } from "next";
import { survey } from "@/shared/api/index.server";
import { Narrow } from "@/shared/ui";
import { LeaningSurvey } from "./leaning-survey";

export const metadata: Metadata = {
  title: "정치 성향 진단", description: "대한민국 정책 쟁점 30문항으로 안보, 외교, 경제, 교육 등 10개 분야의 좌우 성향을 알아보세요.",
  alternates: { canonical: "/leaning" }, openGraph: { url: "/leaning", images: ["/og.png"] },
};

export default async function Leaning() {
  return <Narrow><LeaningSurvey {...await survey()} /></Narrow>;
}
