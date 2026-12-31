import {
  DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Vector3,
} from "three";
import { GRAPH_ISSUES, GRAPH_SIZES } from "@/entities/board";
import { NEAR, type Dot, type Meaning } from "./layout";
import type { LabelName } from "./labels";

type End = { node: Dot; world: Vector3 };
type Edge<T extends End> = { a: T; b: T; strong: boolean; tag: string; bend: number; under: boolean };

/** 뜻이 가까운 점끼리 잇는다. 선택한 점은 가까운 이웃 셋과, 나머지는 저마다 가장 가까운 이웃 하나와 잇는다.
 * 점이 셋 이하이면 가까운 쌍을 모두 잇는다.
 * 가까운지는 서버가 벡터로 계산한 값으로 보고, 벡터가 없는 점이 낀 쌍은 전처럼 같은 태그가 있는지로 본다.
 * 두 점이 함께 가진 태그나 주제어가 있으면 그 이름을 선과 함께 보관하고, 없으면 이름 없이 잇는다. */
export function connect<T extends End>(items: T[], active: string | null, meaning?: Meaning) {
  const edges: Edge<T>[] = [];
  const used = new Set<number>(), few = items.length <= 3;
  const selected = items.findIndex((p) => p.node.id === active);
  for (let i = 0; i < items.length; i++) {
    const a = items[i], strong = i === selected;
    const near: { index: number; tag: string; score: number; d: number }[] = [];
    for (let j = 0; j < items.length; j++) {
      if (j === i || j === selected) continue;
      const b = items[j];
      const known = meaning?.(a.node.id, b.node.id);
      const tag = a.node.tags.find((t) => b.node.tags.includes(t)) ?? "";
      if (known === undefined ? !tag : known < NEAR) continue;
      near.push({ index: j, tag, score: known ?? NEAR, d: a.world.distanceToSquared(b.world) });
    }
    // 뜻이 가까운 순서, 같으면 은하에서 가까운 순서다.
    near.sort((a, b) => b.score - a.score || a.d - b.d);
    for (const { index, tag } of near.slice(0, strong || few ? 3 : 1)) {
      const pair = Math.min(i, index) * items.length + Math.max(i, index);
      if (used.has(pair)) continue;
      used.add(pair);
      const b = items[index];
      // 은하 바깥쪽으로 굽힌다. 한 바퀴 돌아도 같은 글 쌍은 같은 쪽으로 휜다.
      const cross = a.world.x * b.world.z - a.world.z * b.world.x;
      // 글이 셋이면 바깥 두 글의 선은 떠 있는 가운데 글 아래로 돌린다. 그러지 않으면 가운데 글의 선과 겹쳐 이름을 잘못 읽는다.
      const under = items.length === 3 && [a, b].every((p) => Math.hypot(p.world.x, p.world.z) > 0.1);
      edges.push({ a, b, strong, tag, bend: cross < 0 ? -0.19 : 0.19, under });
    }
  }
  return edges.sort((a, b) => Number(b.strong) - Number(a.strong));
}

/** 선 하나당 두 끝점만 GPU에 보내고 두께와 곡률은 정점 셰이더에서 계산한다. */
export function constellation() {
  const count = GRAPH_SIZES.wide + GRAPH_ISSUES + 2;
  const strip = new PlaneGeometry(1, 2, 16);
  const start = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const end = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(strip.index);
  geometry.setAttribute("position", strip.attributes.position);
  geometry.setAttribute("start", start);
  geometry.setAttribute("end", end);
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    uniforms: { time: { value: 0 }, viewport: { value: new Vector2() }, dim: { value: 1 } },
    vertexShader: `
      attribute vec4 start;
      attribute vec4 end;
      uniform vec2 viewport;
      varying vec3 line;
      void main() {
        float t = position.x + .5;
        vec2 delta = end.xy - start.xy;
        vec2 arc = vec2(delta.y,-delta.x) * end.w;
        vec2 p = mix(start.xy,end.xy,t) + 4. * t * (1.-t) * arc;
        vec2 tangent = delta + (4.-8.*t) * arc;
        vec2 normal = vec2(-tangent.y,tangent.x) / max(length(tangent),.0001);
        p += normal * position.y * (1.15 + .5 * start.w);
        gl_Position = vec4((2.*p/viewport-1.) * vec2(1.,-1.),mix(start.z,end.z,t),1.);
        line = vec3(t,position.y,start.w);
      }
    `,
    fragmentShader: `
      uniform float time, dim;
      varying vec3 line;
      void main() {
        float pulse = pow(max(0.,cos(6.283 * line.x - time * 2.)),14.);
        float alpha = mix(.68 * dim,.78 + .22 * pulse,line.z);
        gl_FragColor = vec4(.80,.90,1.,alpha * (1.-smoothstep(.12,.85,abs(line.y))));
      }
    `,
  });
  const lines = new Mesh(geometry, material);
  lines.frustumCulled = false;
  lines.renderOrder = 4;
  type Projected = End & { x: number; y: number; z: number };
  function update(edges: Edge<Projected>[], time: number, width: number, height: number, limit: number) {
    const names: LabelName[] = [];
    const dense = edges.length > 20;
    edges.forEach(({ a, b, strong, tag, bend: side, under }, i) => {
      // 화면의 가로 방향에 비례해 휘므로 돌리는 동안 튀지 않는다.
      const bend = under ? -0.3 * (b.x - a.x) / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) : side;
      start.setXYZW(i, a.x, a.y, a.z, Number(strong));
      end.setXYZW(i, b.x, b.y, b.z, bend);
      if (!tag || (dense && !strong) || names.length >= limit || names.some((n) => n.title === "#" + tag)) return;
      names.push({
        title: "#" + tag,
        x: (a.x + b.x) / 2 + (b.y - a.y) * bend,
        y: (a.y + b.y) / 2 - (b.x - a.x) * bend,
        w: Math.min(118, tag.length * 13 + 26),
      });
    });
    geometry.instanceCount = edges.length;
    lines.visible = edges.length > 0;
    start.needsUpdate = end.needsUpdate = true;
    material.uniforms.time.value = time;
    material.uniforms.viewport.value.set(width, height);
    material.uniforms.dim.value = dense ? 0.5 : 1;
    return names;
  }
  return { lines, update };
}
