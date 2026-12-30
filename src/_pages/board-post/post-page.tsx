import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isBoardId } from "@/entities/board";
import { ThreadView } from "@/features/board-thread";
import { getThread } from "@/shared/api/index.server";
import { Narrow } from "@/shared/ui";

type Props = { params: Promise<{ id: string }> };
const load = (id: string) => (isBoardId(id) ? getThread(id) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const thread = await load((await params).id);
  // 사용자가 쓴 글이라 검색에 내놓지 않는다. 가려진 글은 제목도 내보내지 않는다.
  return { title: thread && !thread.hidden ? thread.post.title : "이슈 게시판", robots: { index: false, follow: false } };
}

export default async function BoardPostPage({ params }: Props) {
  const { id } = await params;
  const thread = await load(id);
  if (!thread) notFound();
  return <Narrow><ThreadView id={id} rendered={thread} /></Narrow>;
}
