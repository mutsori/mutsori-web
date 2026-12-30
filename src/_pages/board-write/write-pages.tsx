import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isBoardId } from "@/entities/board";
import { PostForm } from "@/features/board-write";
import { Narrow } from "@/shared/ui";
import { EditPost } from "./edit-post";

/* 에디터(ProseMirror)는 이 두 화면에서만 불러온다. 글을 읽는 화면의 묶음에는 들어가지 않는다. */
export const newMetadata: Metadata = { title: "이슈 꺼내기", robots: { index: false, follow: false } };
export const editMetadata: Metadata = { title: "글 고치기", robots: { index: false, follow: false } };

export function NewPostPage() {
  return <Narrow><h1>이슈 꺼내기</h1><PostForm /></Narrow>;
}

export async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isBoardId(id)) notFound();
  return <Narrow><h1>글 고치기</h1><EditPost id={id} /></Narrow>;
}
