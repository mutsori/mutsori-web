"use client";
import { useEffect, useState } from "react";
import styled from "styled-components";
import { subText } from "./layout";

const modes = ["system", "light", "dark"] as const;
type Mode = typeof modes[number];
const names = { system: "시스템", light: "라이트", dark: "다크" };

const Group = styled.div`
  ${subText}
  container-type:inline-size;
  div {
    display:grid; grid-template-columns:repeat(3, 1fr); margin-top:var(--space-1);
    border:1px solid var(--field); border-radius:var(--radius-control); overflow:hidden;
  }
  @container (max-width:13rem) { div { grid-template-columns:1fr } }
  button { min-height:var(--tap); padding:0; border:0; background:var(--surface); color:var(--ink); font-size:var(--text-sm) }
  button:focus-visible { outline-offset:-5px; outline-color:currentColor }
  /* 고른 모드는 html의 data-theme으로 칠한다. 저장한 모드가 첫 화면부터 맞게 보인다. */
  html:not([data-theme=light]):not([data-theme=dark]) & [data-mode=system],
  html[data-theme=light] & [data-mode=light],
  html[data-theme=dark] & [data-mode=dark] { background:var(--selected); color:var(--on-selected); font-weight:500 }
`;

/** 시스템, 라이트, 다크를 한 번에 보고 고른다. 고른 값은 기기에 저장한다. */
export function ThemePicker() {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    const sync = () => setMode(document.documentElement.dataset.theme as Mode || "system");
    sync();
    window.addEventListener("appearance", sync);
    return () => window.removeEventListener("appearance", sync);
  }, []);
  return (
    <Group role="group" aria-label="화면 모드">
      화면 모드
      <div>
        {modes.map((next) => (
          <button key={next} type="button" data-mode={next} aria-pressed={mode === next} onClick={() => {
            document.documentElement.dataset.theme = next;
            try { localStorage.setItem("mutsori-theme", next); } catch { /* 현재 탭에서만 적용 */ }
            window.dispatchEvent(new Event("appearance"));
          }}>{names[next]}</button>
        ))}
      </div>
    </Group>
  );
}
