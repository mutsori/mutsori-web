import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, NormalBlending, Points, ShaderMaterial } from "three";
import { armAngle } from "./layout";

const tau = 2 * Math.PI;
type RGB = [number, number, number];
const ice: RGB = [0.51, 0.71, 1], pearl: RGB = [0.86, 0.9, 1], warm: RGB = [1, 0.81, 0.65];
const pink: RGB = [1, 0.45, 0.56];

/** 점 하나가 별(밝은 핵 + 산란광), 구름 또는 빛을 흡수하는 먼지다. 크기는 월드 단위다. */
function cloud(dark = false) {
  const positions: number[] = [], colors: number[] = [], sizes: number[] = [];
  function add(x: number, y: number, z: number, rgb: RGB, light: number, diameter: number, star: boolean | number = false) {
    positions.push(x, y, z);
    colors.push(...rgb, light);
    sizes.push(diameter, Number(star));
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("tint", new Float32BufferAttribute(colors, 4));
    geometry.setAttribute("sizeKind", new Float32BufferAttribute(sizes, 2));
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: dark ? NormalBlending : AdditiveBlending,
      uniforms: { focal: { value: 1 }, fade: { value: 1 } },
      vertexShader: `
        attribute vec4 tint;
        attribute vec2 sizeKind;
        uniform float focal, fade;
        varying vec4 color;
        varying float star;
        varying float seed;
        void main() {
          seed = fract(dot(position, vec3(91.7, 47.3, 73.1)));
          vec4 p = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * p;
          float size = sizeKind.x * focal / max(0.01, -p.z);
          gl_PointSize = max(1.5, size);
          star = sizeKind.y;
          color = vec4(tint.rgb, tint.a * fade * min(1., size / 1.5));
        }
      `,
      fragmentShader: `
        varying vec4 color;
        varying float star;
        varying float seed;
        void main() {
          vec2 p = gl_PointCoord * 2. - 1.;
          float d = dot(p,p);
          float intensity = exp(-4.8*d) * (1.-smoothstep(.65, 1., d));
          if(star > .5) {
            intensity = exp(-10.*d) + .13 * intensity;
            if(star > 1.5) intensity += .25 * exp(-42.*min(abs(p.x),abs(p.y)) - 3.*d);
          }
          ${dark ? "gl_FragColor = vec4(color.rgb, color.a * intensity);" : `
          // 아주 흐린 빛은 8비트로 반올림될 때 초록과 파랑이 먼저 사라져 겹칠수록 붉어진다. 반올림을 고르게 흩는다.
          float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23)) + seed * 61.) * 43758.5);
          gl_FragColor = vec4(floor(color.rgb * color.a * intensity * 255. + grain) / 255., 1.);`}
        }
      `,
    });
    return new Points(geometry, material);
  }
  return { add, finish };
}

export function starField(phone: boolean) {
  let seed = 271828;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const noise = () => random() + random() + random() - 1.5;
  const sky = cloud(), disk = cloud(), dust = cloud(true), front = cloud();
  // 서로 다른 거리의 별과 작게 기운 먼 은하. 카메라가 궤도를 돌 때 가까운 별이 더 많이 움직인다.
  for (let i = 0; i < (phone ? 8500 : 17000); i++) {
    const a = random() * tau, h = random() * 2 - 1;
    const d = 4 + 24 * random() ** 2, r = d * Math.sqrt(1 - h * h);
    const x = r * Math.cos(a), y = d * h, z = r * Math.sin(a);
    const bright = random() ** 9;
    sky.add(x, y, z, i % 9 ? pearl : warm, 0.22 + bright * 0.78, (0.002 + 0.006 * bright) * (d + 2), true);
    if (i % 107 === 0) sky.add(x, y, z, pearl, 0.95, 0.014 * d, 2);
    if (i % 257 === 0) {
      const tilt = random() * tau;
      for (let k = 0; k < 80; k++) {
        const offset = noise() * d * 0.009;
        sky.add(x + offset * Math.cos(tilt), y + offset * Math.sin(tilt) + noise() * d * 0.003, z, warm, 0.03, 0.007 * d);
      }
    }
  }

  const count = phone ? 21000 : 44000;
  const gain = phone ? 2.15 : 1.30;
  for (let i = 0; i < count; i++) {
    // 중심 팽대부는 팔과 별개인 타원체다.
    if (i % 5 === 0) {
      const k = 0.035 + 0.36 * random() ** 1.35;
      disk.add(noise() * k, noise() * k * 0.57, noise() * k, warm, gain * 0.01, 0.009, true);
      if (i % 80 === 0) disk.add(noise() * k, noise() * k * 0.6, noise() * k, warm, gain * 0.0018, 0.32);
      continue;
    }
    const arm = i % 3, r = 0.065 + random() * 1.14;
    const a = armAngle(arm, r);
    const width = i % 4 ? 0.059 : 0.32;
    const distance = r + noise() * width;
    const x = distance * Math.cos(a), z = distance * Math.sin(a);
    const y = noise() * (0.039 + 0.089 * Math.exp(-4 * r)) + 0.018 * Math.sin(a * 2 + r * 6);
    const fade = Math.min(1, (1.21 - r) * 2.9) * (0.73 + 0.16 * Math.sin(r * 35 + arm) + 0.11 * Math.sin(r * 71 - arm * 4));
    const bright = random() ** 8;
    const tone = r < 0.22 || i % 13 === 0 ? warm : i % 4 ? ice : pearl;
    (i % 11 ? disk : front).add(x, y, z, tone, gain * fade * (0.19 + bright * 0.82), 0.006 + 0.009 * bright, true);
    if (i % 37 === 0 && r > 0.23) {
      for (let j = 0; j < 8; j++) {
        const spread = 0.024 * noise();
        disk.add(x + spread, y + noise() * 0.018, z + noise() * 0.028, pearl, gain * fade * 0.34, 0.008, true);
      }
    }
    if (i % 157 === 0) disk.add(x, y, z, tone, fade * gain * 0.013, 0.48);
    if (i % 23 === 0) {
      const nebula = Math.sin(43 * r + arm * 4) > 0.82 && r > 0.49;
      disk.add(x, y * 1.7, z, nebula ? pink : tone, gain * fade * (nebula ? 0.033 : 0.012), nebula ? 0.125 : 0.2);
    }
    if (i % 14 === 0 && r > 0.28) {
      const lane = r - 0.052 + noise() * 0.022;
      dust.add(lane * Math.cos(a), y * 0.55 + 0.04, lane * Math.sin(a), [0.04, 0.024, 0.026], gain * fade * 0.095, 0.026 + random() * 0.065);
    }
  }
  const field = sky.finish(), spiral = disk.finish(), lanes = dust.finish();
  field.renderOrder = -4;
  spiral.renderOrder = -3;
  lanes.renderOrder = -2;
  const nearby = front.finish();
  nearby.renderOrder = 3;
  return { field, spiral, lanes, nearby };
}

/** 태그마다 같은 작은 성단을 기울기를 달리해 놓는다. */
export function clusterStars() {
  const stars = cloud();
  for (let i = 1; i <= 3600; i++) {
    const r = Math.sqrt(i / 3600);
    const a = (i % 2) * Math.PI + 3.8 * Math.log(r + 0.2) + Math.sin(i * 109.3) * 0.42 + Math.cos(i * 341) * 0.38;
    const x = r * Math.cos(a), z = r * Math.sin(a);
    const y = Math.sin(i * 713) * 0.12 * (1 - r);
    stars.add(x, y, z, i % 7 ? ice : warm, (1 - r) * 0.22, 0.012 + (i % 5) * 0.004, true);
    if (!(i % 31)) stars.add(x, y, z, ice, (1 - r) * 0.026, 0.46);
  }
  const points = stars.finish();
  points.renderOrder = -2;
  return points;
}
