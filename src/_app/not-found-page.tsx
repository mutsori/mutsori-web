import { ButtonLink, Narrow } from "@/shared/ui";
import { Notice } from "./shell";

export default function NotFound() {
  return <Narrow><h1>찾는 페이지가 없어요</h1><Notice>주소가 바뀌었거나 아직 공개하지 않은 이슈일 수 있어요.</Notice><ButtonLink href="/issues">모든 이슈 보기</ButtonLink></Narrow>;
}
