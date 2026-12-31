"use client";
import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { SrOnly, type GraphNode } from "@/entities/board";
import { media } from "@/shared/ui";
import { createGalaxy, type Engine, type Mode } from "./engine";
import type { Meaning } from "./layout";

const Canvas = styled.canvas`
  display:block; width:100%; height:100%; touch-action:pan-y; cursor:grab; outline-offset:-3px; user-select:none;
  -webkit-tap-highlight-color:transparent;
  &:active { cursor:grabbing !important }
`;
const Overlay = styled.div`
  position:absolute; inset:0; overflow:hidden; pointer-events:none;
  i, span { position:absolute; top:0; left:0 }
  i { border-radius:50%; border:1.5px solid #f3f9ff; box-shadow:0 0 0 1px #080c16aa, inset 0 0 0 1px #080c16aa }
  span[data-relation] { color:#d8e4f1; font-weight:600; font-size:12px; background:#070c16a8; text-shadow:0 1px 3px #000 }
  span { width:max-content; padding:2px 6px; border-radius:5px; background:#060911d9; font-size:13px; font-weight:600;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:18px }
`;
const Zoom = styled.div`
  display:flex; position:absolute; right:var(--space-3); bottom:10px; border:1px solid var(--divider); border-radius:var(--radius-pill); background:var(--surface);
  button { display:flex; align-items:center; justify-content:center; width:40px; height:40px; padding:0; border:0; border-radius:50%; background:none }
  @media (hover:hover) { button:hover { background:var(--soft) } }
  ${media.phone} { right:6px; bottom:4px }
`;
const icon = (path: string) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
);

type Props = {
  /** 글 없이 찬반 이슈만 띄울 때. */
  issues: boolean; nodes: GraphNode[]; colored: string[]; mode: Mode; active: string | null; locked: boolean; label: string;
  /** 서버가 벡터로 계산한 가까움. 없으면 태그와 제목의 글자로 견준다. */
  meaning?: Meaning;
  onActive: (id: string) => void; onOpen: (id: string) => void;
  /** 첫 장면을 그렸거나 그릴 수 없다고 알려 줄 수 있으면 true. 치워지면 false. */
  onReady: (ready: boolean) => void;
};
/** 그래프를 그리는 부분. 목록이 보인 뒤에 따로 불러온다. 그리기는 engine.ts가 하고 여기서는 자료와 고른 글만 넘긴다. */
export default function GalaxyCanvas({ issues, nodes, colored, meaning, mode, active, locked, label, onActive, onOpen, onReady }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const engine = useRef<Engine | null>(null);
  const handlers = useRef({ onActive, onOpen, onReady });
  useEffect(() => { handlers.current = { onActive, onOpen, onReady }; });

  useEffect(() => {
    const made = createGalaxy(ref.current!, overlay.current!, {
      onActive: (id) => handlers.current.onActive(id),
      onOpen: (id) => handlers.current.onOpen(id),
      unavailable: (value) => { setUnavailable(value); if (value) handlers.current.onReady(true); },
      ready: () => handlers.current.onReady(true),
    });
    engine.current = made;
    return () => { made?.destroy(); engine.current = null; handlers.current.onReady(false); };
  }, []);
  useEffect(() => engine.current?.setMode(mode), [mode]);
  useEffect(() => engine.current?.setData(nodes, colored, meaning), [nodes, colored, meaning]);
  useEffect(() => engine.current?.setActive(active), [active, nodes]);
  useEffect(() => engine.current?.setLocked(locked), [locked]);

  return (
    <>
      <Canvas ref={ref} tabIndex={unavailable ? -1 : 0} aria-hidden={unavailable} role="button" aria-label={label} aria-describedby="galaxy-help" />
      <SrOnly id="galaxy-help">{issues ? "밝은 별 하나가 찬반 이슈 하나예요. 선은 비슷한 주제를 이어요. 방향키로 고르고 Enter로 열어요." : "밝은 별 하나가 찬반 이슈나 글 하나예요. 글은 크기가 공감 수, 색이 첫 태그예요. 빛줄기가 긴 흰 별은 찬반 이슈예요. 선은 비슷한 주제를 이어요. 방향키로 고르고 Enter로 열어요. 모든 글은 아래 목록에서도 읽을 수 있어요."}</SrOnly>
      <Overlay ref={overlay} aria-hidden="true" hidden={unavailable} />
      {unavailable ? <div data-note><p>이 기기에서는 그래프를 볼 수 없어요. {issues ? "이슈는" : "글은"} 목록에서 볼 수 있어요.</p></div> : <Zoom>
        <button type="button" aria-label="축소" title="축소" onClick={() => engine.current?.zoomBy(1 / 1.35)}>{icon("M5 12h14")}</button>
        <button type="button" aria-label="확대" title="확대" onClick={() => engine.current?.zoomBy(1.35)}>{icon("M5 12h14M12 5v14")}</button>
        <button type="button" aria-label="처음 위치로" title="처음 위치로" onClick={() => engine.current?.reset()}>{icon("M4 10a8 8 0 1 1 2 8M4 4v6h6")}</button>
      </Zoom>}
    </>
  );
}
