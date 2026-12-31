import { Schema, type Node } from "prosemirror-model";
import { safeHref } from "./safe-href.ts";

/**
 * 게시판 본문의 스키마. 문단, 굵게, 기울임, 목록, 인용, 링크, 줄바꿈만 있다.
 * 에디터와 서버가 함께 쓴다. prosemirror-view는 가져오지 않으므로 서버에 화면 코드가 들어가지 않는다.
 * 글을 보여 주는 화면은 이 파일을 가져오지 않고 저장된 JSON을 바로 그린다(entities/board/rich-view).
 */
export const richSchema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "inline*", parseDOM: [{ tag: "p" }], toDOM: () => ["p", 0] },
    blockquote: { group: "block", content: "paragraph+", defining: true, parseDOM: [{ tag: "blockquote" }], toDOM: () => ["blockquote", 0] },
    bullet_list: { group: "block", content: "list_item+", parseDOM: [{ tag: "ul" }], toDOM: () => ["ul", 0] },
    ordered_list: { group: "block", content: "list_item+", parseDOM: [{ tag: "ol" }], toDOM: () => ["ol", 0] },
    list_item: { content: "paragraph+", defining: true, parseDOM: [{ tag: "li" }], toDOM: () => ["li", 0] },
    text: { group: "inline" },
    hard_break: { group: "inline", inline: true, selectable: false, parseDOM: [{ tag: "br" }], toDOM: () => ["br"] },
  },
  marks: {
    link: {
      attrs: { href: { validate: (value: unknown) => { if (!safeHref(value)) throw new RangeError("링크 주소"); } } },
      inclusive: false,
      parseDOM: [{ tag: "a[href]", getAttrs: (dom) => { const href = dom.getAttribute("href"); return safeHref(href) ? { href } : false; } }],
      toDOM: (mark) => ["a", { href: mark.attrs.href, rel: "nofollow ugc noopener noreferrer" }, 0],
    },
    strong: {
      parseDOM: [
        { tag: "strong" },
        { tag: "b", getAttrs: (dom) => dom.style.fontWeight !== "normal" && null },
        { style: "font-weight", getAttrs: (value) => /^(bold(er)?|[5-9]\d{2,})$/.test(value) && null },
      ],
      toDOM: () => ["strong", 0],
    },
    em: { parseDOM: [{ tag: "i" }, { tag: "em" }, { style: "font-style=italic" }], toDOM: () => ["em", 0] },
  },
});

/** 스키마가 허용하는 가장 깊은 곳은 doc > 목록 > 항목 > 문단 > 글자다. */
export const RICH_LIMITS = { depth: 5, nodes: 2000, json: 100_000 };

/** PM에 넘기기 전에 모양, 깊이, 노드 수를 본다. 너무 깊은 입력이 재귀를 깊게 만들지 않게 한다. */
function shallow(value: unknown): boolean {
  let nodes = 0;
  const walk = (node: unknown, depth: number): boolean => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return false;
    if (depth > RICH_LIMITS.depth || ++nodes > RICH_LIMITS.nodes) return false;
    const { content, marks } = node as { content?: unknown; marks?: unknown };
    if (marks !== undefined && (!Array.isArray(marks) || marks.length > 3)) return false;
    if (content === undefined) return true;
    return Array.isArray(content) && content.every((child) => walk(child, depth + 1));
  };
  return walk(value, 1);
}

/** 본문에서 서식을 뺀 글. 문단과 줄바꿈은 줄 하나로 센다. */
export const plainText = (doc: Node) => doc.textBetween(0, doc.content.size, "\n", "\n").trim();

/**
 * 받은 JSON을 본문으로 읽는다. 허용하지 않은 노드와 서식, 위험한 링크, 너무 크거나 깊은 문서는 null이다.
 * 통과한 문서는 toJSON()으로 다시 적어 저장하므로 모르는 속성이 남지 않는다.
 */
export function readDoc(value: unknown): Node | null {
  try {
    if (!shallow(value) || JSON.stringify(value).length > RICH_LIMITS.json) return null;
    const doc = richSchema.nodeFromJSON(value);
    if (doc.type !== richSchema.topNodeType) return null;
    doc.check();
    let safe = true;
    doc.descendants((node) => {
      for (const mark of node.marks) if (mark.type === richSchema.marks.link && !safeHref(mark.attrs.href)) safe = false;
      return safe;
    });
    return safe ? doc : null;
  } catch {
    return null;
  }
}
