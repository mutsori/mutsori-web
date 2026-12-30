import type { Dot, Target } from "./layout";

type Point = Target & { node: Dot };
type Label = { x: number; y: number; w: number; id?: string };

/** 제목과 선택 표시는 화면에 평행하게 둔다. 확대 단추와 다른 이름이 먼저 쓴 자리는 피한다. */
export function labels(host: HTMLElement) {
  const marker = document.createElement("i");
  host.append(marker);
  const pool: HTMLElement[] = [];
  let boxes: Label[] = [];
  const positions = new Map<string, number>();
  function draw(points: Point[], chosen: Point | undefined, show: boolean, tags: LabelName[], relations: LabelName[], width: number, height: number) {
    boxes = [];
    if (positions.size > 32) positions.clear();
    marker.hidden = !chosen;
    if (chosen) {
      const r = chosen.r + 3;
      marker.style.width = marker.style.height = 2 * r + "px";
      marker.style.transform = `translate(${chosen.x - r}px,${chosen.y - r}px)`;
    }
    function place(text: string, x: number, y: number, w: number, id?: string) {
      if (x < 0 || x > width || y < 0 || y > height) return false;
      x = Math.max(w / 2 + 2, Math.min(width - w / 2 - 2, x));
      if (y < 12 || y > height - 12 || (y > height - 64 && x + w / 2 > width - 140)) return false;
      if (boxes.some((b) => Math.abs(x - b.x) < (w + b.w) / 2 + 3 && Math.abs(y - b.y) < 25)) return false;
      if (points.some((p) => Math.abs(p.x - x) < w / 2 + p.r + 3 && Math.abs(p.y - y) < p.r + 13)) return false;
      const i = boxes.length;
      if (!pool[i]) {
        pool[i] = document.createElement("span");
        host.append(pool[i]);
      }
      const el = pool[i];
      el.hidden = false;
      el.toggleAttribute("data-relation", !id);
      if (el.textContent !== text) el.textContent = text;
      el.style.maxWidth = w + "px";
      el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      boxes.push({ x, y, w, id });
      return true;
    }
    for (const tag of tags) {
      for (const offset of [0, -16, 16, 32]) if (place(tag.title, tag.x, tag.y + offset, tag.w)) break;
    }
    function nearby(key: string, text: string, x: number, y: number, w: number, offsets: number[][], id?: string) {
      const last = positions.get(key);
      const tryPosition = (index: number) => {
        const [dx, dy] = offsets[index];
        if (!place(text, x + dx, y + dy, w, id)) return false;
        positions.set(key, index);
        return true;
      };
      return (last !== undefined && tryPosition(last)) || offsets.some((_, i) => i !== last && tryPosition(i));
    }
    const few = points.length <= 3 && !tags.length;
    const names = few ? points : chosen && show ? [chosen] : [];
    for (const p of names) {
      for (const w of [height < 300 ? 136 : 172, 102, 76]) {
        const title = few && !("slug" in p.node) ? `${p.node.likes} · ${p.node.title}` : p.node.title;
        const up = p.r + 21, side = p.r + 9 + w / 2;
        if (nearby(p.node.id, title, p.x, p.y, w, [[0, up], [0, -up], [side, 0], [-side, 0],
          [w / 3, -up], [-w / 3, up], [-w / 3, -up], [w / 3, up]], p.node.id)) break;
      }
    }
    for (const link of relations) {
      nearby(link.title, link.title, link.x, link.y, link.w,
        [[0, 0], [0, -15], [0, 15], [0, -27], [-link.w / 2, -15], [link.w / 2, -15], [0, 27], [0, -36], [0, 36], [link.w / 2, 0], [-link.w / 2, 0]]);
    }
    for (let i = boxes.length; i < pool.length; i++) pool[i].hidden = true;
  }
  return {
    draw,
    hit: (x: number, y: number) => boxes.find((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < 12)?.id,
  };
}

export type LabelName = { x: number; y: number; w: number; title: string };
