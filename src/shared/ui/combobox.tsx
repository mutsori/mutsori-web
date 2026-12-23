"use client";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import styled from "styled-components";

/**
 * 글자로 찾거나 단계별로 좁혀 하나를 고르는 입력.
 * 모양과 움직임은 Arc UI Combobox(https://uiarc.dev/components/combobox)를 화면에서 재어 맞췄다.
 * 코드는 가져오지 않았고 색은 우리 토큰을 쓴다. 잰 값과 다르게 둔 값은 wiki/product/interface.md에 있다.
 *
 * 입력한 글자는 이 부품 안에만 있다. name이 없어 양식과 함께 보내지 않고 어디에도 저장하지 않는다.
 */
const EASE = "cubic-bezier(.16,1,.3,1)";

const Root = styled.div`
  display:grid; grid-template-columns:minmax(0,1fr); gap:var(--space-2); min-width:0; font-size:var(--text-sm);
  label { justify-self:start; font-weight:500 }
`;
const Control = styled.div`
  position:relative; display:flex; align-items:center; gap:var(--space-2);
  min-height:var(--control); padding:0 var(--space-3);
  border:1px solid var(--field); border-radius:14px; background:var(--surface); cursor:text;
  &:focus-within, &[data-open] { border-color:var(--ink); box-shadow:inset 0 0 0 1px var(--ink); background:var(--soft) }
  input {
    flex:1; min-width:0; height:calc(var(--control) - 2px); padding:0; border:0; outline:0; background:none;
    font-size:var(--text-base); text-overflow:ellipsis;
  }
  svg { flex:none; color:var(--sub) }
  button {
    display:grid; place-items:center; flex:none; width:var(--tap); height:var(--tap); margin:0 -10px 0 -6px; padding:0;
    border:0; border-radius:var(--radius-pill); background:none; color:var(--sub);
  }
  button:focus-visible { outline-offset:-6px }
  @media (hover:hover) { button:hover { color:var(--ink) } }
  @media (prefers-reduced-motion:no-preference) {
    transition:border-color .14s ${EASE}, background-color .14s ${EASE}, box-shadow .14s ${EASE};
    svg[data-chevron] { transition:transform .14s ${EASE} }
  }
  &[data-open] svg[data-chevron] { transform:rotate(180deg) }
`;
const Popup = styled.div`
  position:fixed; inset:auto; margin:0; padding:5px; overflow:hidden; opacity:0;
  border:1px solid var(--line); border-radius:20px; background:var(--surface); color:var(--ink);
  box-shadow:var(--shadow-floating); font-size:var(--text-base);
  &:popover-open { opacity:1 }
  [data-sizer] { overflow:hidden }
  [role=listbox] { overflow-y:auto; overscroll-behavior:contain; scroll-padding:4px }
  [role=option] {
    display:flex; align-items:center; justify-content:space-between; gap:var(--space-3);
    min-height:var(--tap); padding:6px var(--space-3); border-radius:15px; cursor:pointer; overflow-wrap:anywhere;
  }
  [role=option][data-active] { background:var(--active) }
  [role=option] small { display:block; color:var(--sub); font-size:var(--text-xs) }
  [role=option] svg { flex:none; color:var(--ink) }
  [role=option][data-back] { color:var(--sub) }
  [data-empty] { padding:var(--space-3); color:var(--sub); font-size:var(--text-md) }
  @media (prefers-reduced-motion:no-preference) {
    transition:opacity .08s ${EASE}, display .08s allow-discrete, overlay .08s allow-discrete;
    &:popover-open { transition-duration:.14s; @starting-style { opacity:0 } }
    [data-sizer] { transition:height .14s ${EASE} }
    [data-empty] { animation:combobox-empty .14s ${EASE} }
    @keyframes combobox-empty { from { opacity:0; filter:blur(4px); transform:translateY(-2px) } }
  }
`;
const Hidden = styled.span`
  position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap;
`;

const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export type ComboboxOption = {
  /** 목록 안에서 겹치지 않는 값. */
  id: string;
  label: string;
  /** 이름 아래에 작게 붙이는 설명. */
  note?: string;
  /** 고르면 닫지 않고 다음 단계 목록을 보여 준다. */
  branch?: boolean;
  /** 앞 단계로 돌아가는 줄. */
  back?: boolean;
  /** 지금 고른 값. 체크 표시를 붙인다. */
  selected?: boolean;
};
type Props = {
  label: string;
  /** 고른 값의 이름. 없으면 빈 문자열. */
  value: string;
  placeholder: string;
  /** 지금 입력한 글자에 맞는 목록. 열려 있는 동안 입력이 바뀔 때마다 부른다. */
  options: (query: string) => ComboboxOption[];
  onChoose: (option: ComboboxOption) => void;
  /** 지우기 단추를 눌렀을 때. */
  onClear: () => void;
  /** 목록을 닫았을 때. 단계별로 좁히던 자리를 처음으로 돌릴 때 쓴다. */
  onClose?: () => void;
  /** 맞는 것이 없을 때 보여 주는 말. */
  empty: string;
  /** 화면 읽기 프로그램에 지금 목록이 무엇인지 알려 주는 말. */
  status?: (count: number, query: string) => string;
};

export function Combobox({ label, value, placeholder, options, onChoose, onClear, onClose, empty, status }: Props) {
  const id = useId();
  const control = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const sizer = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const kept = useRef<ComboboxOption[]>([]);
  const composing = useRef(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // -1이면 가리키는 줄이 없다. 원본처럼 열기만 해서는 아무 줄도 가리키지 않는다.
  const [active, setActive] = useState(-1);

  // 닫히며 흐려지는 동안에도 마지막 목록이 보이도록 남겨 둔다.
  const shown = open ? options(query) : kept.current;
  const current = Math.min(active, shown.length - 1);

  function show(next = -1) {
    kept.current = [];
    setOpen(true);
    setActive(next);
  }

  function close() {
    if (!open) return;
    kept.current = shown;
    setOpen(false);
    setQuery("");
    setActive(-1);
    onClose?.();
  }

  /** 열 때는 이미 고른 줄이 목록에 있으면 그 줄을 가리킨다. 없으면 가리키지 않는다. */
  function showAtValue() {
    show(options("").findIndex(option => option.selected));
  }

  function choose(index: number) {
    const option = shown[index];
    if (!option) return;
    const field = input.current!;
    // 한글을 조합하던 중이면 조합을 끝낸다. 그대로 두면 고른 이름 뒤에 마지막 글자가 다시 붙는다.
    if (composing.current) { field.blur(); field.focus(); }
    onChoose(option);
    setQuery("");
    if (option.branch || option.back) {
      // 다음 단계에서는 '이전' 줄 다음, 곧 첫 항목을 가리킨다.
      setActive(option.back ? 0 : 1);
      list.current?.scrollTo(0, 0);
      return;
    }
    kept.current = shown;
    setOpen(false);
    setActive(-1);
    onClose?.();
    // 원본처럼 고른 이름이 살짝 밝아지며 나타난다.
    if (matchMedia("(prefers-reduced-motion:no-preference)").matches) field.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 140, easing: EASE });
    // 손가락으로 쓰는 기기에서는 자판을 내려 결과를 보여 주고, 그 밖에는 원본처럼 입력칸에 초점을 둔다.
    if (matchMedia("(pointer:coarse)").matches) field.blur();
    else requestAnimationFrame(() => field.setSelectionRange(field.value.length, field.value.length));
  }

  useLayoutEffect(() => {
    const box = popup.current!;
    if (!open) { if (box.matches(":popover-open")) box.hidePopover(); return; }
    const anchor = control.current!;
    const viewport = window.visualViewport;
    let scrolled = false;
    function place() {
      const rect = anchor.getBoundingClientRect();
      // 화면 자판이 올라오면 보이는 영역이 줄어든다. 고정 위치는 배치 뷰포트 기준이라 보이는 영역만 따로 잰다.
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const below = bottom - rect.bottom - 8 - 8;
      const above = rect.top - top - 8 - 8;
      // 자판에 가려 목록 자리가 모자라면 입력칸을 한 번만 위로 올린다.
      if (!scrolled && below < 200 && above > below && matchMedia("(pointer:coarse)").matches) {
        scrolled = true;
        window.scrollBy({ top: rect.top - top - 56 });
        return;
      }
      const up = below < 160 && above > below;
      const room = Math.max(up ? above : below, 96);
      box.style.width = rect.width + "px";
      box.style.left = rect.left + "px";
      box.style.top = up ? "auto" : rect.bottom + 8 + "px";
      box.style.bottom = up ? document.documentElement.clientHeight - rect.top + 8 + "px" : "auto";
      list.current!.style.maxHeight = Math.min(300, innerHeight * 0.4, room - 12) + "px";
      resize();
    }
    box.showPopover();
    place();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open]);

  /** 목록 높이가 바뀌면 그 높이로 부드럽게 옮긴다. 처음 열 때는 바로 맞춘다. */
  function resize() {
    const inner = sizer.current?.firstElementChild as HTMLElement | null;
    if (inner) sizer.current!.style.height = inner.offsetHeight + "px";
  }
  useLayoutEffect(() => {
    if (!open) return;
    resize();
    if (current >= 0) list.current?.children[current]?.scrollIntoView({ block: "nearest" });
  });

  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    // 닫힌 채로 글자를 넣기 시작하면 고른 이름을 먼저 비운다. 그러지 않으면 이름 뒤에 글자가 이어 붙는다.
    // 한글 자판은 조합을 시작하기 전에 229를 주므로 조합이 깨지지 않게 여기서 미리 비운다.
    const typing = event.keyCode === 229 || (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey);
    if (!open && value && typing && !event.nativeEvent.isComposing) { event.currentTarget.value = ""; show(); }
    // 한글을 조합하는 중의 Enter와 방향키는 글자를 확정하는 데 쓰인다. Safari는 isComposing 대신 229를 준다.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const last = shown.length - 1;
    if (event.key === "Escape") {
      if (open) { event.preventDefault(); close(); }
    } else if (event.key === "Enter") {
      // 양식을 보내지 않는다. 가리키는 줄이 없으면 아무것도 고르지 않는다.
      event.preventDefault();
      if (!open) showAtValue();
      else if (current >= 0) choose(current);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const down = event.key === "ArrowDown";
      if (!open) showAtValue();
      else if (current < 0) setActive(down ? 0 : last);
      else setActive(Math.max(0, Math.min(last, current + (down ? 1 : -1))));
    } else if (open && current >= 0 && (event.key === "Home" || event.key === "End") && !query) {
      event.preventDefault();
      setActive(event.key === "Home" ? 0 : last);
    }
  }

  return (
    <Root>
      <label htmlFor={id}>{label}</label>
      <Control ref={control} data-open={open || undefined}
        onMouseDown={event => {
          // 아이콘이나 빈 곳을 눌러도 입력칸에 초점을 두고 연다.
          if (event.target !== input.current && !(event.target as Element).closest("button")) { event.preventDefault(); input.current!.focus(); }
          if (!(event.target as Element).closest("button") && !open) showAtValue();
        }}>
        <svg {...icon}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" /></svg>
        <input ref={input} id={id} role="combobox" type="text"
          autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
          aria-autocomplete="list" aria-expanded={open} aria-controls={id + "-list"}
          aria-activedescendant={open && current >= 0 ? `${id}-${current}` : undefined}
          value={open ? query : value} placeholder={open && value ? value : placeholder}
          onChange={event => {
            // 글자를 넣으면 맨 위 결과를 가리켜 Enter로 바로 고를 수 있게 한다.
            // 닫힌 채 붙여 넣거나 지우면 고른 이름을 뺀 새 글자만 남긴다.
            const text = open || !value ? event.target.value : (event.nativeEvent as InputEvent).data ?? "";
            setQuery(text);
            if (open) setActive(text.trim() ? 0 : -1);
            else show(text.trim() ? 0 : -1);
          }}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onBlur={() => { composing.current = false; close(); }} onKeyDown={keyDown} />
        {(value || query) && (
          <button type="button" aria-label={`${label} 지우기`}
            onMouseDown={event => event.preventDefault()}
            onClick={() => { setQuery(""); setActive(-1); onClear(); input.current!.focus(); }}>
            <svg {...icon}><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        )}
        <svg {...icon} data-chevron=""><path d="M6 9.5c2 2.7 4.6 5.5 6 5.5s4-2.8 6-5.5" /></svg>
      </Control>
      <Popup ref={popup} popover="manual" onMouseDown={event => event.preventDefault()}>
        <div data-sizer="">
          <div>
            <div ref={list} role="listbox" id={id + "-list"} aria-label={`${label} 목록`}>
              {shown.map((option, index) => (
                <div key={option.id} role="option" id={`${id}-${index}`} aria-selected={!!option.selected}
                  data-active={current === index || undefined} data-back={option.back || undefined}
                  onMouseMove={() => { if (open && current !== index) setActive(index); }} onClick={() => choose(index)}>
                  <span>
                    {option.back && <span aria-hidden>‹ </span>}{option.label}
                    {option.branch && <Hidden>, 다음 목록 열기</Hidden>}
                    {option.note && <small>{option.note}</small>}
                  </span>
                  {option.branch
                    ? <svg {...icon} width={16} height={16}><path d="m9.5 6 5.5 6-5.5 6" /></svg>
                    : option.selected && <svg {...icon} width={16} height={16}><path d="M5 13.5l4 4L19 7" /></svg>}
                </div>
              ))}
            </div>
            {!shown.length && <div data-empty="" key={query}>{empty}</div>}
          </div>
        </div>
      </Popup>
      <Hidden role="status" aria-live="polite">
        {open ? (shown.length ? status?.(shown.length, query) ?? `${shown.length}개` : empty) : ""}
      </Hidden>
    </Root>
  );
}
