"use client";
import { type ReactNode, useEffect, useState } from "react";
import styled from "styled-components";
import { Select } from "./select";

const modes = ["system", "light", "dark"] as const;
type Mode = typeof modes[number];
const names = { system: "시스템", light: "라이트", dark: "다크" };

const options = modes.map(value => ({ value, label: names[value] }));

const Picker = styled.div`
  position:relative; display:flex; align-items:center; gap:var(--space-3);
  min-height:var(--tap); border-radius:var(--radius-control); color:var(--sub); font-size:var(--text-sm);
  &:hover { background:var(--hover) }
  &:has(input:focus-visible) { outline:3px solid var(--ink); outline-offset:2px }
  > svg { flex:none }
  > span { display:flex; flex:1; flex-wrap:wrap; align-items:center; gap:var(--space-1) }
  [data-mode] { display:none; margin-left:auto; align-items:center; gap:var(--space-1) }
  /* 첫 페인트부터 저장된 설정을 보여 준다. */
  html:not([data-theme=light]):not([data-theme=dark]) & [data-mode=system],
  html[data-theme=light] & [data-mode=light],
  html[data-theme=dark] & [data-mode=dark] { display:inline-flex }
`;

export function ThemePicker({ icon }: { icon: ReactNode }) {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    const sync = () => setMode(document.documentElement.dataset.theme as Mode || "system");
    sync();
    window.addEventListener("appearance", sync);
    return () => window.removeEventListener("appearance", sync);
  }, []);
  function choose(next: Mode) {
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("mutsori-theme", next); } catch { /* 현재 탭에서만 적용 */ }
    window.dispatchEvent(new Event("appearance"));
  }
  return (
    <Picker data-row data-tip={`화면 모드 · ${names[mode]}`}>
      {icon}
      <span aria-hidden="true">화면 모드
        {modes.map(value => (
          <span key={value} data-mode={value}>{names[value]}
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </span>
        ))}
      </span>
      <Select overlay label="화면 모드" value={mode} options={options} onChange={value => choose(value as Mode)} />
    </Picker>
  );
}
