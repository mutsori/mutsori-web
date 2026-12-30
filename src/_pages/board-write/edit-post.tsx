"use client";
import { useEffect, useState } from "react";
import { useMyBoard, type Post, type Thread } from "@/entities/board";
import { useMe } from "@/entities/me";
import { PostForm } from "@/features/board-write";
import { getJson } from "@/shared/api";
import { ButtonLink, Sub } from "@/shared/ui";

/** 고칠 글을 지금 값으로 받아 온다. 저장해 둔 화면의 옛 글로 덮어쓰지 않으려는 것이다. 내 글이 아니면 고칠 수 없다고 알린다. */
export function EditPost({ id }: { id: string }) {
  const { me } = useMe();
  const mine = useMyBoard(Boolean(me), id);
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    getJson<Thread>(`/api/board/posts/${id}`).then((thread) => { if (alive) setPost(thread.hidden ? null : thread.post); }, () => { if (alive) setPost(null); });
    return () => { alive = false; };
  }, [id]);
  const no = (text: string) => <div style={{ minHeight: "30rem" }}><p style={{ margin: "16px 0" }}>{text}</p><ButtonLink href={`/board/${id}`}>글로 돌아가기</ButtonLink></div>;
  if (post === null) return no("고칠 수 있는 글이 없어요.");
  if (me === null) return no("로그인한 뒤에 내 글을 고칠 수 있어요.");
  if (mine && !mine.post?.mine) return no("내가 쓴 글만 고칠 수 있어요.");
  if (!post || !mine) return <Sub style={{ minHeight: "30rem", marginTop: 16 }}>글을 불러오고 있어요.</Sub>;
  return <PostForm post={post} />;
}
