import { alike, prepare, type Prepared } from "@/entities/board";

/**
 * 그래프에서 글이 놓일 자리. 순수 함수라 같은 자료면 늘 같은 자리가 나온다. 좌표는 저장하지 않는다.
 * 반지름 1인 원반의 좌표(u, v)와 은하면에서의 높이(h)를 함께 쓴다.
 *
 * - 공감이 많을수록 가운데다. 공감이 많은 글부터 안쪽 넓이를 채워 나간다.
 * - 뜻이 비슷할수록 가깝다. 먼저 놓인 글 가운데 비슷한 글이 있으면 그 방향으로, 없으면 첫 태그가 가리키는 방향으로 간다.
 *   비슷함은 서버가 벡터로 계산한 값(Meaning)이고, 벡터가 없는 점이 낀 쌍은 태그와 제목의 글자로 견준다.
 *   방향은 보이는 첫 태그들에 한 바퀴를 고르게 나눠 준 것이다. 태그 이름으로 순서를 정하므로 글이 늘거나 줄어도 그대로고,
 *   처음 보는 태그가 생길 때만 조금씩 밀린다. 태그가 몇 개뿐이어도 한쪽으로 쏠리지 않는다.
 * - 원은 겹치지 않는다. 바라는 자리에서 가까운 빈자리를 차례로 찾는다.
 * - 글 하나가 늘어도 뒤섞이지 않는다. 글은 공감 많은 순서로, 같으면 받은 순서(서버는 오래된 글부터 준다)로 하나씩 놓고,
 *   각 글의 자리는 먼저 놓인 글에만 달려 있다. 그래서 새 글은 맨 뒤에 놓이고 앞선 글은 그대로다.
 *   원의 크기를 정하는 배율과 가운데서의 거리는 계단처럼 끊어 두어, 공감 하나로 값이 조금 달라져도 자리가 연달아 바뀌지 않는다.
 * - 찬반 이슈(pinned)는 공감 수와 상관없이 받은 순서대로 가운데부터 먼저 놓는다.
 * - 게시판의 글이나 묶음에서 올라온 이슈는 그 글의 자리에 그대로 두고 그리는 크기(bulk)만 키운다.
 *
 * 찬반, 성향, 글쓴이는 받지도 쓰지도 않는다.
 */
export type Dot = {
  id: string; title: string; tags: string[]; likes: number; pinned?: boolean;
  /** 자리는 공감 수로 정하고 그리는 크기만 이 값으로 정한다. 커져도 다른 글의 자리가 바뀌지 않고, 겹치면 화면에서 벌린다(separate). */
  bulk?: number;
};
const bulkOf = (dot: Dot) => dot.bulk ?? dot.likes;
/** r은 자리를 잡을 때의 반지름이고, 그리는 크기가 다르면 shown에 있다. exact는 뜻에 따라 거리를 맞춘 자리다. 은하 팔 쪽으로 당기지 않는다. */
export type Spot = { u: number; v: number; h: number; r: number; shown?: number; exact?: boolean };
/** 두 점의 뜻이 얼마나 가까운지. 0(관계없음)에서 1(거의 같은 질문)까지다. 한쪽이라도 벡터가 없으면 undefined다. */
export type Meaning = (a: string, b: string) => number | undefined;

/** 원의 넓이는 가장 작은 넓이(3)에 공감 수를 더한 값에 비례한다. */
export const weight = (likes: number) => Math.sqrt(Math.max(0, likes) + 3);

const TAU = Math.PI * 2;
/** 원들이 원반에서 차지하는 넓이의 비율과, 채워 나갈 때 잡는 밀도. */
const FILL = 0.34, DENSITY = 0.42;
/** 글이 몇 개 없을 때 원 하나가 커질 수 있는 한도. */
const LARGEST = 0.2;
/** 바깥으로 갈수록 방향을 틀어 나선 팔처럼 보이게 한다. */
const TWIST = 0.7;
/** 이만큼은 비슷해야 곁에 두고 선으로 잇는다. 벡터로는 느슨하게 관련된 글의 아래 끝(코사인 0.80)이다. */
export const NEAR = 0.4;
/** 비슷한 글 쪽으로 끌릴 때 제 태그의 방향이 갖는 무게. */
const OWN = 0.6;
const NEARBY = 1600, TRIES = 12000;
/** 가운데서의 거리를 끊는 간격과, 배율을 끊는 비율. */
const STEP = 0.025, GRADE = 1.25;

/** 글자에서 0 이상 1 미만의 값을 만든다(FNV-1a). 무작위가 아니라 같은 글자면 늘 같다. */
export function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) / 0x100000000;
}

/** 놓는 순서. 찬반 이슈를 받은 순서대로 먼저, 다음은 공감 많은 순서다. 같으면 받은 순서를 지킨다. */
export const byLikes = <T extends { likes: number; pinned?: boolean }>(dots: T[]) =>
  dots.map((dot, index) => ({ dot, index }))
    .sort((a, b) => Number(b.dot.pinned ?? false) - Number(a.dot.pinned ?? false) || (a.dot.pinned ? 0 : b.dot.likes - a.dot.likes) || a.index - b.index)
    .map((one) => one.dot);

/** 원 하나의 반지름을 정하는 배율. 무리마다 같은 배율을 쓰려면 arrange에 넘긴다. */
export function scaleOf(dots: Dot[]) {
  if (!dots.length) return 0;
  const exact = dots.reduce((sum, dot) => sum + weight(dot.likes) ** 2, 0);
  // 넓이의 합을 1.25배 단위로 올려 잡는다. 글이 조금 늘어서는 배율이 바뀌지 않는다.
  const mass = GRADE ** Math.ceil(Math.log(exact) / Math.log(GRADE) - 1e-9);
  return Math.min(Math.sqrt(FILL / mass), LARGEST / weight(Math.max(...dots.map((dot) => dot.likes))));
}

export function arrange(dots: Dot[], scale = scaleOf(dots), meaning?: Meaning): Map<string, Spot> {
  const order = byLikes(dots);
  const spots = new Map<string, Spot>();
  const placed: { id: string; ready: Prepared; turn: number; spot: Spot }[] = [];
  const gap = order.length > 60 ? 0.007 : 0.03;
  // 첫 태그마다 방향을 하나씩 고르게 나눠 준다. 순서는 태그 이름에서만 나온다.
  const firsts = [...new Set(dots.map((dot) => dot.tags[0] ?? ""))].sort((a, b) => hash(a) - hash(b) || (a < b ? -1 : 1));
  let filled = 0;
  for (const dot of order) {
    const r = scale * weight(dot.likes);
    const ready = prepare(dot);
    // 비슷한 글 셋까지의 방향을 비슷한 만큼 섞는다.
    const close = placed.map((other) => ({ other, score: meaning?.(dot.id, other.id) ?? alike(ready, other.ready) })).filter((one) => one.score >= NEAR)
      .sort((a, b) => b.score - a.score).slice(0, 3);
    // 제 태그의 방향에 비슷한 글들의 방향을 비슷한 만큼 섞는다. 비슷한 글이 많아도 한 방향으로만 몰리지 않는다.
    const own = (firsts.indexOf(dot.tags[0] ?? "") / firsts.length) * TAU;
    let x = OWN * Math.cos(own), y = OWN * Math.sin(own);
    for (const { other, score } of close) { x += score * Math.cos(other.turn); y += score * Math.sin(other.turn); }
    const turn = Math.atan2(y, x) + (hash(dot.id) - 0.5) * (close.length ? 0.4 : 1.1);
    const reach = Math.min(1 - r, Math.round(Math.sqrt(filled / DENSITY) / STEP) * STEP);
    const angle = turn + TWIST * reach;
    const wish = { u: reach * Math.cos(angle), v: reach * Math.sin(angle) };
    let best = wish, least = Infinity;
    // 겹친 깊이와 원반 밖으로 나간 길이. 둘 다 0이면 빈자리다.
    const tryAt = (u: number, v: number) => {
      let deep = Math.max(0, Math.hypot(u, v) + r - 1);
      for (const { spot } of placed) {
        const over = spot.r + r + gap - Math.hypot(u - spot.u, v - spot.v);
        if (over > deep) deep = over;
        if (deep >= least) break;
      }
      if (deep < least) { least = deep; best = { u, v }; }
      return deep <= 0;
    };
    // 먼저 같은 거리의 고리를 따라 양옆으로 찾는다. 한 방향에 글이 몰려도 가운데서의 거리는 지키고 원반을 고르게 채운다.
    let found = tryAt(wish.u, wish.v);
    const arc = (r * 0.5) / Math.max(reach, r);
    ring: for (let j = 1; !found && j * arc <= Math.PI; j++) {
      for (const side of [1, -1]) for (const off of [0, 0.7, -0.7]) {
        const d = Math.max(0, Math.min(1 - r, reach + off * r)), a = angle + side * j * arc;
        if ((found = tryAt(d * Math.cos(a), d * Math.sin(a)))) break ring;
      }
    }
    for (let k = 1; !found && k < TRIES; k++) {
      // 고리에 없으면 가까운 곳은 촘촘히, 그래도 없으면 원반 끝까지 성기게 찾는다.
      const d = r * (k < NEARBY ? 0.28 * Math.sqrt(k) : 0.28 * Math.sqrt(NEARBY) + 0.9 * Math.sqrt(k - NEARBY)), a = k * 2.399963 + angle;
      if (d > 2) break;
      found = tryAt(wish.u + d * Math.cos(a), wish.v + d * Math.sin(a));
    }
    // 빈자리를 찾지 못했을 때만 원반 안으로 당긴다.
    const out = Math.hypot(best.u, best.v);
    const base = out + r > 1 ? { u: (best.u * (1 - r)) / out, v: (best.v * (1 - r)) / out, r } : { ...best, r };
    const spot = { ...base, h: altitude(dot.id, out) };
    spots.set(dot.id, spot);
    placed.push({ id: dot.id, ready, turn, spot });
    filled += r * r;
  }
  if (dots.some((dot) => dot.bulk !== undefined)) {
    // 키운 별까지 더한 넓이가 원반에서 정한 비율을 넘으면 모두 같은 비율로 줄여 그린다. 자리와 서로의 크기 차례는 그대로다.
    const area = dots.reduce((sum, dot) => sum + (scale * weight(bulkOf(dot))) ** 2, 0);
    const fit = scale * Math.min(1, Math.sqrt(FILL / area));
    for (const dot of dots) spots.get(dot.id)!.shown = fit * weight(bulkOf(dot));
  }
  return spots;
}

/**
 * 글이 셋 이하일 때는 제목 자리를 남기고 조금 더 크게 그린다.
 * 모든 쌍의 뜻을 알면 거리가 뜻을 따른다. 둘이면 가까울수록 붙고, 셋이면 첫 점을 가운데에 둔 삼각형의 세 변이 저마다 뜻을 따른다.
 * 하나라도 모르면 전처럼 정해 둔 자리에 놓는다.
 */
export function sparseSpots(dots: Dot[], short: boolean, meaning?: Meaning): Map<string, Spot> {
  const reach = short ? 0.72 : 0.92;
  const order = byLikes(dots);
  const scale = (short ? 0.24 : 0.26) / weight(Math.max(7, ...dots.map(bulkOf)));
  const size = (dot: Dot) => weight(bulkOf(dot)) * scale;
  // 원이 닿지 않고 원반을 벗어나지 않는 거리 안에서, 관계없으면 멀고 거의 같으면 가깝다.
  const widest = order.length ? (1 - Math.max(...order.map(size))) / reach : 1;
  const gap = (i: number, j: number) => {
    const score = meaning?.(order[i].id, order[j].id);
    return score === undefined ? undefined : Math.max((size(order[i]) + size(order[j])) / reach + 0.12, Math.min(widest, 1.25 - score));
  };
  let offsets = order.length === 2 ? [[-0.5, 0], [0.5, 0]] : [[0, 0], [0.66, -0.42], [-0.66, 0.42]];
  const a = order.length > 1 ? gap(0, 1) : undefined, b = order.length > 2 ? gap(0, 2) : undefined, c = order.length > 2 ? gap(1, 2) : undefined;
  const exact = order.length === 2 ? a !== undefined : a !== undefined && b !== undefined && c !== undefined;
  if (exact && order.length === 2) offsets = [[-a! / 2, 0], [a! / 2, 0]];
  if (exact && order.length === 3) {
    // 가운데 점에서 본 두 점 사이의 각. 세 변으로 삼각형을 만들 수 없으면 일직선에 놓는다.
    const angle = Math.acos(Math.max(-1, Math.min(1, (a! * a! + b! * b! - c! * c!) / (2 * a! * b!))));
    const first = Math.atan2(-0.42, 0.66);
    offsets = [[0, 0], [a! * Math.cos(first), a! * Math.sin(first)], [b! * Math.cos(first + angle), b! * Math.sin(first + angle)]];
  }
  return new Map(order.map((dot, i) => {
    const [u, v] = offsets[i];
    return [dot.id, { u: u * reach, v: v * reach, h: altitude(dot.id, Math.hypot(u, v)), r: size(dot), ...(exact && { exact }) }];
  }));
}

// 중심의 글은 빛나는 핵 바로 위에 띄워 가리지 않게 한다. 글이 늘어도 고유한 높이를 유지한다.
function altitude(id: string, distance: number) {
  return distance < 0.01 ? 0.33 : (hash(id + ":height") - 0.5) * 0.38;
}

export type Target = { x: number; y: number; r: number };

/**
 * 원근 투영 뒤에 겹친 글만 카메라에 평행하게 벌린다. 원래의 깊이와 반지름은 지킨다.
 * 매번 원래 자리에서 시작해야 돌렸다가 돌아와도 글이 밀려나지 않는다.
 */
export function separate(points: Target[], gap: number, width: number, height: number, zoom: number) {
  for (let pass = 0; pass < 10; pass++) {
    let changed = false;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = 0; j < i; j++) {
        const b = points[j], space = a.r + b.r + gap;
        const dx = a.x - b.x, dy = a.y - b.y;
        if (Math.abs(dx) >= space || Math.abs(dy) >= space) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (space - d <= 0.1) continue;
        const push = (space - d) * 0.5;
        const x = d ? dx / d * push : push, y = d ? dy / d * push : 0;
        a.x += x; a.y += y;
        b.x -= x; b.y -= y;
        changed = true;
      }
    }
    // 처음 위치에서는 모든 글이 보이게 하고 확대하면 자연스럽게 화면 밖으로 나가게 한다.
    const margin = Math.max(0, zoom - 1) * width;
    for (const p of points) {
      const pad = p.r + 6 - margin;
      const x = Math.max(pad, Math.min(width - pad, p.x));
      const y = Math.max(pad, Math.min(height - pad, p.y));
      // 단추 왼쪽부터 완만하게 들어 올려 회전 중 자리가 튀지 않게 한다.
      const lift = Math.max(0, Math.min(1, (x - width + 170 + pad) / 36));
      const ceiling = height - pad - 53 * lift;
      if (p.x !== x || p.y !== Math.min(y, ceiling)) changed = true;
      p.x = x;
      p.y = Math.min(y, ceiling);
    }
    if (!changed) break;
  }
}

/** 별과 성운, 글이 같은 세 개의 로그 나선 팔을 따라간다. */
export function armAngle(arm: number, radius: number) {
  return arm * TAU / 3 + 3.5 * Math.log(radius + 0.18) + 0.35 + 0.065 * Math.sin(radius * 19 + arm);
}

/** 비슷한 글끼리의 거리가 크게 바뀌지 않게 자기 자리 근처의 팔 쪽으로만 조금 당긴다. */
export function nearArm(spot: Spot) {
  const radius = Math.hypot(spot.u, spot.v);
  if (radius < 0.15) return { ...spot, h: spot.h * 0.65 };
  if (spot.exact) return { ...spot, h: spot.h * 0.54 };
  let u = spot.u, v = spot.v, best = Infinity;
  for (let i = -14; i <= 14; i++) {
    const r = Math.max(0.15, Math.min(1 - spot.r, radius + i / 80));
    for (let arm = 0; arm < 3; arm++) {
      const a = armAngle(arm, r), x = r * Math.cos(a), z = r * Math.sin(a);
      const gap = Math.hypot(x - spot.u, z - spot.v);
      if (gap < best) {
        best = gap;
        const pull = Math.min(0.68, 0.14 / gap);
        u = spot.u + (x - spot.u) * pull;
        v = spot.v + (z - spot.v) * pull;
      }
    }
  }
  return { ...spot, u, v, h: spot.h * 0.54 };
}
