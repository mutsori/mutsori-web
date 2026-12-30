import type { Metadata } from "next";
import { Suspense } from "react";
import { publishedIssues } from "@/features/board-galaxy";
import { issueTitles, listPosts, popularTags } from "@/shared/api/index.server";
import { BoardView, BoardViewFromUrl } from "./board-view";

/* 사용자가 쓴 글이라 검색에 내놓지 않는다. 사이트맵에도 넣지 않는다. */
export const metadata: Metadata = { title: "이슈 게시판", description: "다뤘으면 하는 이슈를 꺼내고 공감하는 곳이에요.", robots: { index: false, follow: false } };

export default async function BoardPage() {
  const [rendered, tags, titles] = await Promise.all([listPosts(), popularTags(), issueTitles()]);
  const published = publishedIssues(titles);
  return (
    // 주소의 순서, 태그, 쪽, 연 글은 브라우저에서 읽는다. 그 전에는 최신순 첫 쪽을 같은 모양으로 보여 준다.
    <Suspense fallback={<BoardView rendered={rendered} tags={tags} published={published} sort="new" tag="" page={1} open={null} />}>
      <BoardViewFromUrl rendered={rendered} tags={tags} published={published} />
    </Suspense>
  );
}
