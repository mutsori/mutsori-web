"use client";
import { baseKeymap, chainCommands, exitCode, lift, toggleMark, wrapIn } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { inputRules, wrappingInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import type { MarkType, NodeType } from "prosemirror-model";
import { liftListItem, splitListItem, wrapInList } from "prosemirror-schema-list";
import { EditorState, type Command } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import { richStyle, type RichDoc } from "@/entities/board";
import { plainText, readDoc, richSchema } from "@/shared/lib/rich-text";
import { safeHref } from "@/shared/lib/safe-href";
import { Button, Input } from "@/shared/ui";

/*
 * 게시판 본문 에디터. ProseMirror의 공식 꾸러미만 쓰고 스키마는 서버와 같은 것(shared/lib/rich-text)을 쓴다.
 * 붙여넣은 글은 스키마의 parseDOM을 거치므로 문단, 굵게, 기울임, 목록, 인용, http·https 링크만 남는다.
 * 한글을 조합하는 동안의 글쇠는 ProseMirror가 단축키로 넘기지 않으므로 글자가 깨지지 않는다.
 */
const { nodes, marks } = richSchema;

const Frame = styled.div`
  margin-top:var(--space-1); border:1px solid var(--field); border-radius:var(--radius-control); background:var(--surface);
  &[data-invalid] { border-color:var(--error) }
  &:focus-within { outline:2px solid var(--ink); outline-offset:1px }
  [role=toolbar] { display:flex; flex-wrap:wrap; gap:2px; padding:4px; border-bottom:1px solid var(--line) }
  [role=toolbar] button {
    display:inline-flex; align-items:center; justify-content:center; min-width:var(--tap); height:var(--tap); padding:0 var(--space-2);
    border:0; border-radius:6px; background:none; font-size:var(--text-sm); font-weight:500;
    &:focus-visible { outline-offset:-3px }
    &[aria-pressed=true], &[aria-expanded=true] { background:var(--selected); color:var(--on-selected) }
    &:disabled { color:var(--line) }
  }
  [data-link] { display:flex; flex-wrap:wrap; gap:var(--space-2); align-items:center; padding:var(--space-2); border-bottom:1px solid var(--line) }
  [data-link] input { flex:1 1 12rem; width:auto; margin:0 }
  [data-link] button { min-height:var(--tap); padding:0 var(--space-3) }
  [data-link] p { flex-basis:100%; color:var(--error); font-size:var(--text-sm) }
  [data-area] { position:relative; min-height:14rem }
  [data-area] [contenteditable] {
    position:relative; min-height:14rem; max-height:60vh; overflow-y:auto; padding:var(--space-3); outline:none;
    word-wrap:break-word; white-space:pre-wrap; white-space:break-spaces; font-variant-ligatures:none;
    ${richStyle}
    li { position:relative }
  }
  [data-hint] { position:absolute; top:var(--space-3); left:var(--space-3); right:var(--space-3); color:var(--sub); pointer-events:none }
`;

const inside = (state: EditorState, type: NodeType) => {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) if ($from.node(depth).type === type) return true;
  return false;
};
const marked = (state: EditorState, type: MarkType) => {
  const { from, to, empty, $from } = state.selection;
  return empty ? Boolean(type.isInSet(state.storedMarks ?? $from.marks())) : state.doc.rangeHasMark(from, to, type);
};
/** 같은 목록 안이면 풀고, 다른 목록이면 종류만 바꾸고, 아니면 목록으로 묶는다. */
const toggleList = (type: NodeType): Command => (state, dispatch) => {
  if (inside(state, type)) return liftListItem(nodes.list_item)(state, dispatch);
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type === nodes.bullet_list || node.type === nodes.ordered_list) {
      if (dispatch) dispatch(state.tr.setNodeMarkup($from.before(depth), type));
      return true;
    }
  }
  return wrapInList(type)(state, dispatch);
};
const toggleQuote: Command = (state, dispatch) => (inside(state, nodes.blockquote) ? lift(state, dispatch) : wrapIn(nodes.blockquote)(state, dispatch));
const lineBreak: Command = chainCommands(exitCode, (state, dispatch) => {
  if (dispatch) dispatch(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView());
  return true;
});

const plugins = [
  inputRules({
    rules: [
      wrappingInputRule(/^\s*([-*])\s$/, nodes.bullet_list),
      wrappingInputRule(/^(\d+)\.\s$/, nodes.ordered_list),
      wrappingInputRule(/^\s*>\s$/, nodes.blockquote),
    ],
  }),
  keymap({
    "Mod-z": undo, "Shift-Mod-z": redo, "Mod-y": redo,
    "Mod-b": toggleMark(marks.strong), "Mod-i": toggleMark(marks.em),
    "Shift-Enter": lineBreak,
    Enter: splitListItem(nodes.list_item),
  }),
  keymap(baseKeymap),
  history(),
];

const TOOLS = [
  { key: "strong", label: "굵게", text: <b>가</b>, run: toggleMark(marks.strong), on: (s: EditorState) => marked(s, marks.strong) },
  { key: "em", label: "기울임", text: <i>가</i>, run: toggleMark(marks.em), on: (s: EditorState) => marked(s, marks.em) },
  { key: "bullet", label: "글머리 목록", text: "• 목록", run: toggleList(nodes.bullet_list), on: (s: EditorState) => inside(s, nodes.bullet_list) },
  { key: "ordered", label: "번호 목록", text: "1. 목록", run: toggleList(nodes.ordered_list), on: (s: EditorState) => inside(s, nodes.ordered_list) },
  { key: "quote", label: "인용", text: "” 인용", run: toggleQuote, on: (s: EditorState) => inside(s, nodes.blockquote) },
] as const;
type Marks = Record<(typeof TOOLS)[number]["key"] | "link", boolean> & Record<`can-${(typeof TOOLS)[number]["key"]}`, boolean>;
const read = (state: EditorState) => {
  const out: Record<string, boolean> = { link: marked(state, marks.link) };
  for (const tool of TOOLS) { out[tool.key] = tool.on(state); out[`can-${tool.key}`] = tool.run(state); }
  return out as Marks;
};
const same = (a: Marks, b: Marks) => (Object.keys(a) as (keyof Marks)[]).every((key) => a[key] === b[key]);

/**
 * initial로 한 번 만들고, 바뀔 때마다 JSON과 글자 수를 알린다. 글자 수는 서식을 뺀 글로 센다. 처음 받은 글도 한 번 알린다(first).
 * 다른 글로 바꾸려면 key를 바꿔 새로 만든다.
 */
export function Editor({ initial, onChange, labelledBy, describedBy, invalid }: {
  initial: RichDoc | null; onChange: (doc: RichDoc, length: number, first: boolean) => void; labelledBy: string; describedBy?: string; invalid?: boolean;
}) {
  const area = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const changed = useRef(onChange);
  changed.current = onChange;
  const [tools, setTools] = useState<Marks | null>(null);
  const [empty, setEmpty] = useState(true);
  const [link, setLink] = useState<{ href: string; error: string } | null>(null);
  const linkId = useId();

  useEffect(() => {
    const doc = (initial && readDoc(initial)) || undefined;
    const made = new EditorView(area.current!, {
      state: EditorState.create({ schema: richSchema, doc, plugins }),
      attributes: { role: "textbox", "aria-multiline": "true", "aria-labelledby": labelledBy, ...(describedBy && { "aria-describedby": describedBy }) },
      dispatchTransaction(tr) {
        const next = made.state.apply(tr);
        made.updateState(next);
        setTools((now) => { const fresh = read(next); return now && same(now, fresh) ? now : fresh; });
        if (!tr.docChanged) return;
        const length = [...plainText(next.doc)].length;
        setEmpty(next.doc.childCount === 1 && next.doc.firstChild!.type === nodes.paragraph && next.doc.firstChild!.childCount === 0);
        changed.current(next.doc.toJSON() as RichDoc, length, false);
      },
    });
    view.current = made;
    setTools(read(made.state));
    const length = doc ? [...plainText(doc)].length : 0;
    setEmpty(length === 0);
    if (doc) changed.current(doc.toJSON() as RichDoc, length, true);
    return () => { made.destroy(); view.current = null; };
    // 처음 한 번만 만든다. 이름표의 id는 바뀌지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function run(command: Command) {
    const now = view.current;
    if (!now) return;
    command(now.state, now.dispatch, now);
    now.focus();
  }
  function openLink() {
    const now = view.current;
    if (!now) return;
    if (link) return setLink(null);
    const { $from } = now.state.selection;
    const current = marks.link.isInSet($from.marks())?.attrs.href ?? "";
    setLink({ href: String(current), error: "" });
  }
  function applyLink() {
    const now = view.current;
    if (!now || !link) return;
    const raw = link.href.trim();
    const href = /^https?:\/\//i.test(raw) ? raw : raw ? `https://${raw}` : "";
    if (!safeHref(href)) return setLink({ ...link, error: "http나 https로 시작하는 주소만 넣을 수 있어요." });
    const { from, to, empty: collapsed } = now.state.selection;
    const mark = marks.link.create({ href });
    const tr = collapsed
      ? now.state.tr.replaceSelectionWith(richSchema.text(href, [mark]), false)
      : now.state.tr.removeMark(from, to, marks.link).addMark(from, to, mark);
    now.dispatch(tr.scrollIntoView());
    setLink(null);
    now.focus();
  }
  function removeLink() {
    const now = view.current;
    if (!now) return;
    const { from, to, empty: collapsed, $from } = now.state.selection;
    let [start, end] = [from, to];
    if (collapsed) {
      // 커서가 링크 안에 있으면 그 링크 전체에서 푼다.
      const parent = $from.parent;
      const base = $from.start();
      parent.forEach((child, at) => {
        if (marks.link.isInSet(child.marks) && base + at <= from && from <= base + at + child.nodeSize) { start = Math.min(start, base + at); end = Math.max(end, base + at + child.nodeSize); }
      });
    }
    now.dispatch(now.state.tr.removeMark(start, end, marks.link));
    setLink(null);
    now.focus();
  }

  return (
    <Frame data-invalid={invalid || undefined}>
      <div role="toolbar" aria-label="글 꾸미기">
        {TOOLS.map((tool) => (
          <button key={tool.key} type="button" aria-label={tool.label} title={tool.label} aria-pressed={tools?.[tool.key] ?? false}
            disabled={!tools || (!tools[`can-${tool.key}`] && !tools[tool.key])}
            onMouseDown={(event) => event.preventDefault()} onClick={() => run(tool.run)}>{tool.text}</button>
        ))}
        <button type="button" aria-label="링크" title="링크" aria-pressed={tools?.link ?? false} aria-expanded={Boolean(link)} aria-controls={link ? linkId : undefined}
          disabled={!tools} onMouseDown={(event) => event.preventDefault()} onClick={openLink}>링크</button>
      </div>
      {link && (
        <div data-link id={linkId}>
          <Input type="url" inputMode="url" aria-label="링크 주소" placeholder="https://" value={link.href} autoFocus
            aria-invalid={Boolean(link.error)}
            onChange={(event) => setLink({ href: event.target.value, error: "" })}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") { event.preventDefault(); applyLink(); }
              if (event.key === "Escape") { event.preventDefault(); setLink(null); view.current?.focus(); }
            }} />
          <Button type="button" onClick={applyLink}>넣기</Button>
          {tools?.link && <Button type="button" onClick={removeLink}>링크 풀기</Button>}
          {link.error && <p role="alert">{link.error}</p>}
        </div>
      )}
      <div data-area>
        <div ref={area} style={{ display: "contents" }} />
        {tools && empty && <p data-hint aria-hidden="true">어떤 이슈인지, 왜 다뤘으면 하는지 적어 주세요.</p>}
      </div>
    </Frame>
  );
}
