import { Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { GRAPH_ISSUES, GRAPH_SIZES, type GraphNode } from "@/entities/board";
import { arrange, nearArm, scaleOf, separate, sparseSpots, type Meaning } from "./layout";
import { labels, type LabelName } from "./labels";
import { connect, constellation } from "./links";
import { nebulae } from "./nebula";
import { ISSUE_TONE, ISSUE_TONES, issueStars, satellites, STAR, tagColors } from "./nodes";
import { dotsOf, isIssue, pastIds } from "./published";
import { detail } from "./quality";
import { clusterStars, starField } from "./stars";

export const initialYaw = 1.11, initialPitch = 0.57;
const distance = 3;
/** 한 번에 그리는 점의 한도. 글과 함께 띄우는 찬반 이슈까지다. */
const CAPACITY = GRAPH_SIZES.wide + GRAPH_ISSUES;
/** 찬반 이슈끼리 모이는 성단의 번호. 태그 색을 받지 않은 글은 0이다. */
const ISSUES = -1;
type Cluster = { title: string; center: Vector3; size: number };
type Body = {
  node: GraphNode;
  home: Vector3; size: number;
  cluster: Cluster; offset: Vector3; small: number;
  from: Vector3; before: number; world: Vector3; radius: number;
  x: number; y: number; z: number; r: number;
};
type View = {
  yaw: number; pitch: number; zoom: number; tags: number; change: number;
  active: string | null; anchor: string | null; title: boolean; focus: number; time: number;
};

/** 월드 좌표에서 장면을 만든 뒤 투영한 좌표를 글 이름, 누르는 범위와 공유한다. */
export function universe(canvas: HTMLCanvasElement, overlay: HTMLElement, renderer: WebGLRenderer) {
  const scene = new Scene(), camera = new PerspectiveCamera(40, 1, 0.05, 50);
  const phone = canvas.clientHeight < 300;
  const { field, spiral, lanes, nearby } = starField(phone);
  const { clouds, noise } = nebulae(phone);
  const bodies = issueStars(CAPACITY), swarm = satellites(CAPACITY);
  const colors = tagColors(canvas), captions = labels(overlay);
  const links = constellation(), stars = clusterStars();
  // 태그 색마다 하나, 찬반 이슈에 하나다.
  const clusters = [...colors, ISSUE_TONE].map(() => stars.clone());
  scene.add(field, spiral, lanes, nearby, clouds, bodies, swarm.dust, links.lines, ...clusters);
  let width = 0, height = 0, radius = 0, ratio = 1, level = 0;
  let items: Body[] = [], groups: Cluster[] = [];
  let edges: ReturnType<typeof connect<Body>> = [], connected: string | null | undefined, meaning: Meaning | undefined;
  const matrix = new Matrix4(), point = new Vector3(), target = new Vector3();

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    ratio = Math.min(devicePixelRatio, detail[level].ratio, height < 300 ? 1.5 : 2);
    swarm.dust.material.uniforms.ratio.value = ratio;
    renderer.setClearColor(0x060911);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    radius = Math.min(width * 0.46, height * 0.64);
    camera.aspect = width / height;
    camera.fov = Math.atan(height / (2 * radius * distance)) * 360 / Math.PI;
    camera.updateProjectionMatrix();
  }

  function setData(nodes: GraphNode[], colored: string[], near?: Meaning) {
    meaning = near;
    const old = new Map(items.map((p) => [p.node.id, p]));
    const short = height < 300;
    const { dots, seats } = dotsOf(nodes);
    const placed = seats.length <= 3 ? sparseSpots(seats, short, meaning) : arrange(seats, undefined, meaning);
    const spots = new Map(nodes.map((node, i) => [node, placed.get(seats[i].id)!]));
    const buckets = new Map([...colored.map((_, i) => i + 1), 0, ISSUES].map((i) => [i, [] as GraphNode[]]));
    // 분야가 색을 받은 태그와 같은 이슈는 그 성단에, 나머지 이슈는 찬반 이슈 성단에 둔다.
    const tone = (n: GraphNode) => colored.indexOf(n.tags[0]) + 1 || (isIssue(n) ? ISSUES : 0);
    for (const node of nodes) buckets.get(tone(node))!.push(node);
    const sets = [...buckets].filter(([, list]) => list.length);
    const common = Math.min(...sets.map(([, list]) => scaleOf(list.map((node) => dots.get(node)!))));
    const parents = new Map(items.flatMap((p) => pastIds(p.node).map((id) => [id, p] as const)));
    groups = [];
    items = [];
    for (const [key, list] of sets) {
      const group = { title: key === ISSUES ? "찬반 이슈" : key ? "#" + colored[key - 1] : "그 밖의 태그", center: new Vector3(), size: 0 };
      groups.push(group);
      const local = arrange(list.map((node) => dots.get(node)!), common, meaning);
      for (const node of list) {
        const p = nearArm(spots.get(node)!), g = local.get(node.id)!;
        const home = new Vector3(p.u, p.h, p.v);
        const previous = old.get(node.id) ?? pastIds(node).map((id) => old.get(id)).find(Boolean)
          ?? parents.get(node.id);
        const i = items.length;
        const color = isIssue(node) ? ISSUE_TONES[node.tone % ISSUE_TONES.length] : colors[key];
        bodies.setColorAt(i, color);
        swarm.colors.setXYZ(i, color.r, color.g, color.b);
        bodies.geometry.attributes.bundle.setX(i, isIssue(node) ? STAR.issue : node.posts ? STAR.group : STAR.post);
        items.push({
          node, home, size: (p.shown ?? p.r) * (nodes.length <= 3 ? 0.32 : 0.24),
          cluster: group, offset: new Vector3(g.u, g.h, g.v), small: g.r * 0.73,
          from: previous?.world.clone() ?? home, before: previous?.radius ?? 0,
          world: home.clone(), radius: 0, x: 0, y: 0, z: 0, r: 0,
        });
      }
    }
    bodies.count = items.length;
    swarm.colors.needsUpdate = true;
    swarm.dust.geometry.instanceCount = items.length;
    swarm.dust.geometry.setDrawRange(0, Math.min(180, Math.floor(5400 / items.length)));
    bodies.geometry.attributes.bundle.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    connected = undefined;
  }

  // 성단은 화면에서 서로 가리지 않도록 카메라 앞의 서로 다른 깊이에 놓는다.
  function placeClusters(tags: number) {
    const cols = Math.min(3, groups.length), rows = Math.ceil(groups.length / cols);
    const dx = (width - 10) / cols, dy = (height - 40) / rows;
    const size = Math.min(dx * 0.42, (dy - 22) * 0.55);
    clusters.forEach((cloud, i) => {
      const group = groups[i];
      cloud.visible = Boolean(group && tags > 0);
      if (!cloud.visible) return;
      const row = Math.floor(i / cols), n = Math.min(cols, groups.length - row * cols);
      const x = dx * (i % cols - (n - 1) / 2), y = height / 2 - dy * (row + 0.55) - 9;
      const z = Math.sin(8 * i) * 0.24, k = (distance - z) / (radius * distance);
      group.center.set(x * k, y * k, z).applyQuaternion(camera.quaternion);
      group.size = size * k;
      cloud.position.copy(group.center);
      cloud.scale.setScalar(group.size * 1.2);
      cloud.rotation.set(0.18 + i * 0.06, i, 0.19);
    });
    return { size, dx };
  }

  function draw(view: View) {
    const { yaw, pitch, zoom, tags, active, focus, change } = view;
    if (!width || !height || !items.length) return;
    const chosen = items.find((p) => p.node.id === active);
    const range = distance / Math.min(1.29, zoom);
    camera.zoom = zoom * range / distance;
    camera.updateProjectionMatrix();
    camera.position.setFromSphericalCoords(range, Math.PI / 2 - pitch, yaw);
    // 바로 위나 아래를 지나 뒤집혀도 화면이 튀지 않게 카메라의 위쪽을 기울기에 맞춘다.
    camera.up.set(-Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.cos(yaw));
    camera.lookAt(0, 0, 0);
    camera.rotateZ(-0.31 * (1 - tags));
    const { size, dx } = placeClusters(tags);
    for (const p of items) {
      p.world.copy(p.home);
      if (tags) p.world.lerp(point.copy(p.offset).multiplyScalar(p.cluster.size).add(p.cluster.center), tags);
      p.radius = p.size * (1 - tags) + p.small * p.cluster.size * tags;
      if (change < 1) {
        p.world.lerp(p.from, 1 - change);
        p.radius += (p.before - p.radius) * (1 - change);
      }
    }
    if (connected !== active) {
      edges = connect(items, active, meaning);
      connected = active;
    }
    const anchor = items.find((p) => p.node.id === view.anchor);
    if (anchor && focus) camera.position.add(target.copy(anchor.world).multiplyScalar(focus));
    camera.updateMatrixWorld();
    const names: LabelName[] = [];
    if (tags > 0.92) {
      for (const group of groups) {
        point.copy(group.center).project(camera);
        names.push({
          title: group.title, x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2 - size * 0.81 * zoom - 7,
          w: Math.min(dx - 4, group.title.length * 14 + 12),
        });
      }
    }
    const focal = radius * distance * camera.zoom;
    // 먼 별은 조금씩만 밀리고 원반·글·먼지는 같은 카메라로 본다.
    const turn = yaw - initialYaw;
    field.rotation.y = turn - 0.16 * Math.sin(turn);
    const quality = detail[level];
    clouds.visible = tags < 1 && quality.samples > 0;
    clouds.material.uniforms.fade.value = (1 - tags) * 0.39;
    for (const layer of [spiral, field, lanes, nearby, stars]) {
      layer.material.uniforms.focal.value = focal * ratio;
      const fade = layer === field ? 1 : layer === stars ? tags : 1 - tags;
      layer.material.uniforms.fade.value = fade * (layer === stars ? 1 : 0.92 / Math.pow(quality.fraction, 0.75));
      layer.visible = fade > 0;
    }
    for (const p of items) {
      point.copy(p.world).applyMatrix4(camera.matrixWorldInverse);
      const depth = -point.z;
      point.applyMatrix4(camera.projectionMatrix);
      p.x = (point.x + 1) * width / 2;
      p.y = (1 - point.y) * height / 2;
      p.z = point.z;
      // 깊이에 따른 크기 변화의 절반만 남긴다. 공감 수가 주된 크기 차이여야 한다.
      p.r = Math.max(3.5, p.radius * focal / Math.sqrt(range * depth));
    }
    separate(items, items.length > 30 ? 3 : 8, width, height, zoom);
    items.forEach((p, i) => {
      p.world.set(p.x * 2 / width - 1, 1 - p.y * 2 / height, p.z).unproject(camera);
      const depth = -point.copy(p.world).applyMatrix4(camera.matrixWorldInverse).z;
      const r = p.r * depth / focal;
      matrix.makeScale(r, r, r).setPosition(p.world);
      bodies.setMatrixAt(i, matrix);
      swarm.centers.setXYZW(i, p.world.x, p.world.y, p.world.z, r);
    });
    swarm.centers.needsUpdate = bodies.instanceMatrix.needsUpdate = true;
    const limit = tags > 0.08 ? 0 : height < 300 ? 2 : 3;
    const relations = links.update(edges, view.time, width, height, limit);
    renderer.render(scene, camera);
    captions.draw(items, chosen, view.title, names, relations, width, height);
  }

  return {
    resize, draw, setData,
    quality(next: number) {
      if (level === next) return;
      level = next;
      clouds.material.uniforms.steps.value = detail[level].samples;
      for (const layer of [field, spiral, lanes, nearby]) {
        layer.geometry.setDrawRange(0, Math.floor(layer.geometry.attributes.position.count * detail[level].fraction));
      }
      resize();
    },
    hit(x: number, y: number, touch: boolean) {
      const label = captions.hit(x, y);
      if (label) return label;
      let id = null, best = Infinity;
      for (const p of items) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d <= Math.max(p.r + 3, touch ? 24 : 7) && d - p.r < best) {
          best = d - p.r;
          id = p.node.id;
        }
      }
      return id;
    },
    dispose() {
      for (const mesh of [field, spiral, lanes, nearby, clouds, stars, bodies, swarm.dust, links.lines]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      noise.dispose();
      clouds.dispose();
      bodies.dispose();
      overlay.replaceChildren();
    },
  };
}
