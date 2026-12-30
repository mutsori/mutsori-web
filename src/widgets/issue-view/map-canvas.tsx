"use client";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import styled from "styled-components";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { box, fit, leaves, union, visible, wheelStep, type Box } from "./map-zoom";

const Place = styled.div`
  /* Safari는 비율과 max-height로 정한 높이를 height:100%로 물려주지 않아 지도가 아래로 넘친다. 그래서 자리에 직접 붙인다. */
  position:absolute; inset:0;
  /* 한 손가락은 화면 스크롤에 쓰고 두 손가락만 지도가 받는다. */
  svg[data-map] { display:block; width:100%; height:100%; touch-action:pan-x pan-y }
  svg[data-map][data-zoomed] { cursor:grab }
  svg[data-map][data-zoomed]:active { cursor:grabbing }
  path { cursor:pointer }
  /* 얼마나 확대하든 이름은 화면에서 같은 크기로 보인다. */
  text {
    font-size:calc(var(--f) * 1px / var(--k)); stroke-width:calc(var(--f) * .24px / var(--k));
    font-weight:700; fill:var(--ink); stroke:var(--surface); stroke-linejoin:round; paint-order:stroke; pointer-events:none; text-anchor:middle;
  }
`;
const controls = `
  position:absolute; border:1px solid var(--field); border-radius:var(--radius-control); background:var(--surface); overflow:hidden;
`;
const Zooms = styled.div`
  ${controls} right:0; bottom:0; display:flex; flex-direction:column;
  button { display:grid; place-items:center; width:var(--tap); height:var(--tap); border:0; background:none; color:var(--ink) }
  button + button { border-top:1px solid var(--line) }
  button:disabled { color:var(--field) }
  button:focus-visible { outline-offset:-3px }
  @media (hover:hover) { button:not(:disabled):hover { background:var(--soft) } }
`;
const Up = styled.button`
  ${controls} left:0; top:0; display:flex; align-items:center; gap:6px; min-height:var(--tap); padding:0 14px 0 10px;
  color:var(--ink); font-size:var(--text-md); font-weight:500;
  @media (hover:hover) { &:hover { background:var(--soft) } }
`;
const Hint = styled.div`
  position:absolute; inset:0; display:grid; place-items:center; pointer-events:none; opacity:0; transition:opacity .2s;
  span { padding:10px 16px; border-radius:var(--radius-pill); background:var(--ink); color:var(--surface); font-size:var(--text-md); font-weight:500 }
  &[data-on] { opacity:1 }
`;
const icon = { width: 18, height: 18, viewBox: "0 0 18 18", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const NATION_LABEL = 50;
const NATION_MAX = 12;

type Props = {
  viewBox: string;
  label: string;
  /** 고른 시·도의 범위와 이름 크기. 없으면 전국이다. */
  region?: { v: string; f: number };
  /** 고른 시·도에서 한 단계 위로 간다. */
  onUp: () => void;
  children: ReactNode;
};

/** 확대하고 움직이는 지도. 그림은 children으로 받고 옮기는 일만 한다. */
export function MapCanvas({ viewBox, label, region, onUp, children }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const layer = useRef<SVGGElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const behavior = useRef<ZoomBehavior<SVGSVGElement, unknown>>(undefined);
  /** k는 지금 화면에 맞춘 배율, untouched는 맞춘 뒤 손대지 않았는지다. */
  const fitted = useRef({ k: 1, untouched: true });
  const [at, setAt] = useState({ min: true, max: false });
  const [hint, setHint] = useState("");

  const frame = (): Box => visible(box(viewBox), svg.current?.clientWidth ?? 0, svg.current?.clientHeight ?? 0);
  const move = useEffectEvent((animate: boolean) => {
    const node = svg.current, zooming = behavior.current;
    if (!node || !zooming) return;
    const to = region ? fit(box(region.v), frame()) : { k: 1, x: 0, y: 0 };
    fitted.current = { k: to.k, untouched: true };
    zooming.scaleExtent([1, Math.max(NATION_MAX, to.k * 5)]);
    layer.current!.style.setProperty("--f", String(region ? region.f * to.k : NATION_LABEL));
    const target = zoomIdentity.translate(to.x, to.y).scale(to.k);
    const still = !animate || matchMedia("(prefers-reduced-motion:reduce)").matches;
    if (still) select(node).interrupt().call(zooming.transform, target);
    else select(node).transition().duration(450).call(zooming.transform, target);
  });
  const world = useEffectEvent(() => (region ? union(frame(), box(region.v)) : frame()));
  const look = useEffectEvent(() => frame());
  const changed = useEffectEvent((k: number, byHand: boolean) => {
    const max = behavior.current!.scaleExtent()[1];
    const next = { min: k < 1.01, max: k > max * 0.99 };
    setAt(now => (now.min === next.min && now.max === next.max ? now : next));
    if (!byHand) return;
    fitted.current.untouched = false;
    if (region && leaves(k, fitted.current.k)) onUp();
  });

  useEffect(() => {
    const node = svg.current!;
    const zooming = zoom<SVGSVGElement, unknown>()
      .extent(() => { const f = look(); return [[f.x, f.y], [f.x + f.w, f.y + f.h]]; })
      .filter(event => event.type === "wheel" ? event.ctrlKey || event.metaKey
        : event.type.startsWith("touch") ? event.touches.length > 1 : !event.button && !event.ctrlKey)
      .wheelDelta(wheelStep)
      .constrain((t, [[x0, y0], [x1, y1]]) => {
        const w = world();
        const slide = (a: number, b: number) => (b > a ? (a + b) / 2 : Math.min(0, a) || Math.max(0, b));
        return t.translate(slide(t.invertX(x0) - w.x, t.invertX(x1) - w.x - w.w), slide(t.invertY(y0) - w.y, t.invertY(y1) - w.y - w.h));
      })
      .on("zoom", ({ transform, sourceEvent }) => {
        layer.current?.setAttribute("transform", transform.toString());
        layer.current?.style.setProperty("--k", transform.k);
        changed(transform.k, Boolean(sourceEvent));
      });
    behavior.current = zooming;
    select(node).call(zooming).on("dblclick.zoom", null);
    move(false);

    // 화면을 내리다가 지도에 걸리지 않게, 지도 위에서 마우스를 움직인 사람에게만 방법을 알린다.
    let aimed = false;
    let timer: ReturnType<typeof setTimeout>;
    const aim = (event: PointerEvent) => { if (event.pointerType === "mouse" && (event.movementX || event.movementY)) aimed = true; };
    const leave = () => { aimed = false; setHint(""); };
    const wheel = (event: WheelEvent) => {
      // 더 확대할 수 없을 때 브라우저가 화면 전체를 확대하지 않게 한다.
      if (event.ctrlKey || event.metaKey) { event.preventDefault(); return setHint(""); }
      if (!aimed || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
      setHint(`${/Mac|iPad|iPhone/.test(navigator.platform) ? "⌘ 키를" : "Ctrl 키를"} 누른 채 스크롤하면 확대돼요`);
      clearTimeout(timer);
      timer = setTimeout(() => setHint(""), 1200);
    };
    node.addEventListener("pointermove", aim);
    node.addEventListener("pointerleave", leave);
    node.addEventListener("wheel", wheel, { passive: false });
    const resized = new ResizeObserver(() => { if (fitted.current.untouched) move(false); });
    resized.observe(node);
    return () => {
      clearTimeout(timer);
      resized.disconnect();
      select(node).interrupt().on(".zoom", null);
      node.removeEventListener("pointermove", aim);
      node.removeEventListener("pointerleave", leave);
      node.removeEventListener("wheel", wheel);
    };
  }, []);

  const shown = useRef(region?.v);
  useEffect(() => {
    if (shown.current === region?.v) return;
    shown.current = region?.v;
    move(true);
  }, [region?.v]);

  function home() {
    plus.current?.focus({ preventScroll: true });
    if (region) return onUp();
    fitted.current = { k: 1, untouched: true };
    animated(0);
  }
  function animated(factor: number) {
    const duration = matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 250;
    const moving = select(svg.current!).transition().duration(duration);
    if (factor) moving.call(behavior.current!.scaleBy, factor);
    else moving.call(behavior.current!.transform, zoomIdentity);
  }
  function step(factor: number) {
    if (region && leaves(select(svg.current!).property("__zoom").k * factor, fitted.current.k)) return onUp();
    fitted.current.untouched = false;
    animated(factor);
  }

  return (
    <Place>
      <svg ref={svg} data-map data-zoomed={at.min ? undefined : ""} viewBox={viewBox} role="img" aria-label={label}>
        <g ref={layer}>{children}</g>
      </svg>
      {(region || !at.min) && <Up type="button" onClick={home}>
        <svg {...icon}><path d="M11 4 6 9l5 5" /></svg>전국 지도
      </Up>}
      <Zooms role="group" aria-label="지도 크기">
        <button ref={plus} type="button" aria-label="확대" aria-disabled={at.max || undefined} onClick={() => step(2)}><svg {...icon}><path d="M9 3v12M3 9h12" /></svg></button>
        <button type="button" aria-label="축소" disabled={at.min && !region} onClick={() => step(0.5)}><svg {...icon}><path d="M3 9h12" /></svg></button>
      </Zooms>
      <Hint aria-hidden data-on={hint ? "" : undefined}><span>{hint}</span></Hint>
    </Place>
  );
}
