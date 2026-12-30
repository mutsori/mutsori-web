"use client";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import styled from "styled-components";
import { ErrorText } from "./controls";

const Root = styled.div`
  display:block; min-width:0; font-size:var(--text-sm);
  &[data-overlay] {
    position:absolute; inset:0;
    > div:first-child { margin:0; height:100% }
    input { opacity:0; height:100%; min-height:0; padding:0 }
  }
`;
const Trigger = styled.div`
  position:relative; margin-top:var(--space-1);
  input {
    width:100%; min-width:0; min-height:var(--control); padding:4px 38px 4px var(--space-3);
    background:var(--surface); border:1px solid var(--field); border-radius:var(--radius-control);
    font-size:var(--text-base); text-overflow:ellipsis; cursor:pointer;
  }
  input[aria-invalid=true] { border-color:var(--error) }
  input:disabled { opacity:.55; cursor:default }
  svg { position:absolute; right:12px; top:calc(50% - 8px); pointer-events:none }
  input[aria-expanded=true] + svg { transform:rotate(180deg) }
`;
const Menu = styled.div`
  position:fixed; inset:auto; margin:0; padding:4px; background:var(--surface); color:var(--ink);
  overscroll-behavior:contain; overflow-y:auto; scroll-padding:4px;
  border:1px solid var(--field); border-radius:var(--radius-control); box-shadow:var(--shadow-floating);

  [role=option] {
    display:flex; align-items:center; justify-content:space-between; gap:8px;
    min-height:var(--tap); padding:var(--space-2) var(--space-3); cursor:pointer; overflow-wrap:anywhere;
    &[aria-selected=true] { font-weight:700; background:var(--soft) }
    &[data-highlighted] { background:var(--selected); color:var(--on-selected); outline:none }
  }
`;

type Props = {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
  /** 별도 표시가 있는 한 줄 전체를 선택 영역으로 쓴다. */
  overlay?: boolean;
};

export function Select({ label, value, options, onChange, disabled, error, overlay }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const selected = options.findIndex(o => o.value === value);
  const [active, setActive] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const open = active !== null && !disabled;
  const shown = options.filter(o => o.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const current = Math.min(active ?? 0, shown.length - 1);

  function close() {
    setQuery("");
    setActive(null);
  }

  function choose(index: number) {
    if (shown[index]) onChange(shown[index].value);
    close();
  }

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = input.current!;
    const list = menu.current!;
    const viewport = window.visualViewport;
    function position() {
      const rect = anchor.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const width = viewport?.width ?? innerWidth;
      const bottom = top + (viewport?.height ?? innerHeight);
      const above = rect.top - top - 14;
      const below = bottom - rect.bottom - 14;
      const up = below < 240 && above > below;
      const w = Math.min(Math.max(160, rect.width), width - 16);
      list.style.width = w + "px";
      list.style.left = Math.max(left + 8, Math.min(rect.left, left + width - w - 8)) + "px";
      list.style.maxHeight = Math.max(0, Math.min(320, up ? above : below)) + "px";
      list.style.top = (up ? rect.top - list.offsetHeight - 6 : rect.bottom + 6) + "px";
    }
    list.showPopover();
    position();
    const resize = new ResizeObserver(position);
    resize.observe(anchor);
    resize.observe(list);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      list.hidePopover();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open) menu.current?.children[current]?.scrollIntoView({ block: "nearest" });
  }, [open, current, query]);

  function keyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Tab") return close();
    if (e.key === "Escape") {
      if (open) { e.preventDefault(); close(); }
      return;
    }
    if (e.key === "Enter" || (e.key === " " && !query)) {
      e.preventDefault();
      if (open) choose(current);
      else setActive(Math.max(0, selected));
      return;
    }
    const last = shown.length - 1;
    const targets: Record<string, number> = {
      ArrowDown: open ? Math.min(last, current + 1) : Math.max(0, selected),
      ArrowUp: open ? Math.max(0, current - 1) : selected < 0 ? last : selected,
      Home: 0, End: last, PageDown: Math.min(last, current + 6), PageUp: Math.max(0, current - 6),
    };
    if (Object.hasOwn(targets, e.key)) {
      e.preventDefault();
      setActive(targets[e.key]);
    }
  }

  return (
    <Root data-overlay={overlay || undefined}>
      {!overlay && <label htmlFor={id}>{label}</label>}
      <Trigger>
        {/* 휴대폰에서 목록을 열 때 화면 자판이 올라와 가리지 않게 한다. 실제 자판으로는 그대로 찾을 수 있다. */}
        <input readOnly={overlay} aria-label={overlay ? label : undefined} id={id} role="combobox" ref={input} disabled={disabled} autoComplete="off" inputMode="none"
          aria-autocomplete={overlay ? "none" : "list"} aria-expanded={open} aria-controls={id + "-list"}
          aria-activedescendant={open && current >= 0 ? id + "-" + current : undefined}
          aria-invalid={!!error} aria-describedby={error ? id + "-error" : undefined}
          value={open && !overlay ? query : options[selected]?.label ?? ""}
          placeholder={options[selected]?.label ?? "골라 주세요"}
          onFocus={e => { if (!overlay) e.target.select(); }} onClick={event => {
            event.currentTarget.focus({ preventScroll: true });
            if (open) close();
            else setActive(Math.max(selected, 0));
          }}
          onKeyDown={keyDown} onBlur={close}
          onChange={e => { setQuery(e.target.value); setActive(0); }} />
        {!overlay && <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m3 6 5 5 5-5" /></svg>}
      </Trigger>
      <Menu id={id + "-list"} ref={menu} role="listbox" aria-label={label} popover="manual"
        onMouseDown={e => e.preventDefault()}>
        {open && shown.map((option, index) => (
          <div key={option.value} id={id + "-" + index} role="option"
            aria-selected={option.value === value} data-highlighted={index === current || undefined}
            onMouseMove={() => setActive(index)} onClick={() => choose(index)}>
            {option.label}{option.value === value && <span aria-hidden>✓</span>}
          </div>
        ))}
        {open && !shown.length && <div role="status">일치하는 항목이 없어요.</div>}
      </Menu>
      {error && <ErrorText id={id + "-error"} role="alert">{error}</ErrorText>}
    </Root>
  );
}
