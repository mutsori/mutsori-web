"use client";
import { Button, Narrow } from "@/shared/ui";
import { Notice } from "./shell";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Narrow><h1>화면을 불러오지 못했어요</h1><Notice>잠시 뒤 다시 시도해 주세요.</Notice><Button type="button" onClick={reset}>다시 시도하기</Button></Narrow>;
}
