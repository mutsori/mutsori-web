import { getIssue } from "@/shared/api/index.server";
import { issueImage } from "@/shared/lib/og";
import { TOPICS } from "@/shared/config";

/** 페이지가 수정 시각을 ?v=로 붙이므로 내용이 바뀌면 카카오톡 같은 곳도 새 이미지를 받는다. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const issue = await getIssue((await params).slug);
  if (!issue) return new Response(null, { status: 404 });
  return issueImage(TOPICS[issue.topic], issue.question, { "Cache-Control": "public, max-age=3600, s-maxage=86400" });
}
