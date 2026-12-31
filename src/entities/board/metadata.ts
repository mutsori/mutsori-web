import type { Metadata } from "next";
import { SITE_NAME } from "@/shared/config";

const description = "다뤘으면 하는 이슈를 꺼내고 공감하는 곳이에요.";
const images = [{ url: "/board.jpg", width: 1200, height: 630, alt: "뭇소리 이슈 게시판의 은하와 선으로 이어진 밝은 별들" }];

export function boardShareMetadata(post?: { id: string; title: string }): Metadata {
  const title = post?.title ?? "이슈 게시판";
  const url = post ? `/board/${post.id}` : "/board";
  return {
    title, description, robots: { index: false, follow: false },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "ko_KR", title, description, url, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
