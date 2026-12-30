import { Fragment, type ReactNode } from "react";
import styled, { css } from "styled-components";
import { safeHref } from "@/shared/lib/safe-href";
import type { RichDoc, RichNode } from "./model";

/** 본문의 모양. 에디터도 같은 조각을 써서 쓰는 화면과 읽는 화면이 같게 보인다. */
export const richStyle = css`
  line-height:1.7; overflow-wrap:anywhere;
  /* :where로 낮춰 아래의 간격 규칙이 이기게 한다. */
  :where(p, blockquote, ul, ol) { margin:0 }
  & > * + *, blockquote > * + * { margin-top:var(--space-3) }
  ul, ol { padding-left:var(--space-6) }
  li + li { margin-top:var(--space-1) }
  blockquote { padding-left:var(--space-4); border-left:3px solid var(--line); color:var(--sub) }
  a { text-decoration:underline; text-underline-offset:3px }
`;
const Rich = styled.div`${richStyle}`;

function inline(node: RichNode, key: number): ReactNode {
  if (node.type === "hard_break") return <br key={key} />;
  if (node.type !== "text" || typeof node.text !== "string") return null;
  let out: ReactNode = node.text;
  for (const mark of node.marks ?? []) {
    if (mark.type === "strong") out = <strong>{out}</strong>;
    else if (mark.type === "em") out = <em>{out}</em>;
    else if (mark.type === "link" && safeHref(mark.attrs?.href))
      out = <a href={mark.attrs.href} target="_blank" rel="nofollow ugc noopener noreferrer">{out}</a>;
  }
  return <Fragment key={key}>{out}</Fragment>;
}
const BLOCKS = { blockquote: "blockquote", bullet_list: "ul", ordered_list: "ol", list_item: "li" } as const;
function block(node: RichNode, key: number): ReactNode {
  // 빈 문단은 줄 하나의 높이를 남긴다.
  if (node.type === "paragraph") return <p key={key}>{node.content?.length ? node.content.map(inline) : <br />}</p>;
  if (!Object.hasOwn(BLOCKS, node.type)) return null;
  const Tag = BLOCKS[node.type as keyof typeof BLOCKS];
  return <Tag key={key}>{node.content?.map(block)}</Tag>;
}

/**
 * 저장한 본문(ProseMirror JSON)을 React 요소로 그린다. HTML 문자열을 만들거나 넣지 않으므로 글 속의 태그는 글자로만 보인다.
 * 서버가 같은 스키마로 검사한 문서만 저장하지만, 여기서도 아는 노드와 http·https 링크만 그린다.
 * 에디터와 ProseMirror를 가져오지 않는다.
 */
export function RichView({ doc }: { doc: RichDoc }) {
  return <Rich>{doc.content?.map(block)}</Rich>;
}
