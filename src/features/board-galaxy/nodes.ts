import {
  AdditiveBlending, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  InstancedMesh, PlaneGeometry, Points, ShaderMaterial,
} from "three";

/** 두 테마 모두 태그 알약의 어두운 화면용 토큰을 쓴다. */
export function tagColors(canvas: HTMLCanvasElement) {
  const probe = document.createElement("span");
  probe.hidden = true;
  canvas.parentElement!.append(probe);
  const colors = [0, 1, 2, 3, 4].map((i) => {
    probe.style.color = `var(--tag-${i}-night)`;
    return new Color(getComputedStyle(probe).color).convertLinearToSRGB();
  });
  probe.remove();
  return colors;
}

/** 찬반 이슈끼리 모이는 성단의 빛. */
export const ISSUE_TONE = new Color("#e6efff").convertLinearToSRGB();
/**
 * 찬반 이슈의 별빛. 모두 흰 별로 보이되 온기만 조금씩 다르고, 공개한 차례대로 돌아가며 쓴다.
 * 이슈의 내용과 상관없다. 태그 색이나 정당·찬반의 색으로 읽히지 않게 짙게 하지 않는다.
 */
export const ISSUE_TONES = ["#fff3e0", "#dce9ff", "#ffe9df", "#f4f6ff"].map((hex) => new Color(hex).convertLinearToSRGB());
/** 별의 종류. bundle 속성으로 넘긴다. */
export const STAR = { post: 0, group: 1, issue: 2 };

/**
 * 글 하나는 밝은 별 하나와 그 주변의 성단이다. 카메라를 향한 삼각형 두 개만 쓰고
 * 원근과 공감 수를 적용한 지름, 첫 태그 색과 별의 종류를 한 번에 넘긴다.
 * 묶음은 가는 고리를 두르고, 찬반 이슈는 빛줄기가 길고 대각선으로도 뻗는다. 어느 것도 면이 있는 행성처럼 그리지 않는다.
 */
export function issueStars(count: number) {
  const geometry = new PlaneGeometry(2, 2);
  geometry.setAttribute("bundle", new InstancedBufferAttribute(new Float32Array(count), 1));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float bundle;
      varying vec3 tint;
      varying vec2 offset;
      varying float group;
      void main() {
        vec4 center = viewMatrix * instanceMatrix[3];
        offset = position.xy * 3.6;
        center.xy += offset * instanceMatrix[0].x;
        tint = instanceColor;
        group = bundle;
        gl_Position = projectionMatrix * center;
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 offset;
      varying float group;
      void main() {
        float r = length(offset);
        float px = fwidth(r);
        float issue = step(1.5, group);
        float twin = step(.5, group) * (1. - issue) * (1. - smoothstep(.035,.035 + px,abs(r - 1.18)));
        float core = 1. - smoothstep(.5 - .5 * px,.5 + .5 * px,r);
        float halo = exp(-.68 * r*r);
        float ray = exp(-15. * min(abs(offset.x), abs(offset.y)) - r);
        vec2 slant = vec2(offset.x + offset.y, offset.x - offset.y) * .7071;
        float spike = exp(-11. * min(abs(offset.x), abs(offset.y)) - .36 * r) + .7 * exp(-15. * min(abs(slant.x), abs(slant.y)) - .8 * r);
        ray = max(ray, issue * spike * (1. - smoothstep(2.3, 3.5, max(abs(offset.x), abs(offset.y)))));
        vec3 color = mix(tint, vec3(1.), .76 * exp(-13. * r*r));
        float opacity = max(core, twin);
        gl_FragColor = vec4(color, opacity + (1. - opacity) * (.51 * halo + .63 * ray));
      }
    `,
  });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}

/** 글마다 같은 수의 미세한 별을 흩뿌린다. 좌표와 첫 태그 색은 글과 공유한다.
 * 배경 입자 수를 줄여도 이 층을 남겨 이슈가 모인 부분은 계속 밝게 보인다. */
export function satellites(count: number) {
  const geometry = new InstancedBufferGeometry();
  const positions = [], sizes = [];
  for (let i = 1; i <= 180; i++) {
    const a = i * 2.399963, d = 0.47 + 3.5 * ((i * 37) % 181) / 181;
    positions.push(Math.cos(a) * d, Math.sin(i * 43) * d * 0.29, Math.sin(a) * d);
    sizes.push(1.7 + (i % 8) * 0.36, 0.63 - d * 0.13);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("sizeLight", new Float32BufferAttribute(sizes, 2));
  const centers = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const colors = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("center", centers);
  geometry.setAttribute("tone", colors);
  const material = new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false,
    uniforms: { ratio: { value: 1 } },
    vertexShader: `
      attribute vec2 sizeLight;
      attribute vec4 center;
      attribute vec3 tone;
      uniform float ratio;
      varying vec4 light;
      void main() {
        vec3 local = position;
        vec2 radius = normalize(center.xz + vec2(.001));
        local.xz = mat2(radius.y,-radius.x,radius.x,radius.y) * vec2(position.x,position.z*.61);
        gl_Position = projectionMatrix * viewMatrix * vec4(center.xyz + center.w * local,1.);
        gl_PointSize = sizeLight.x * ratio;
        light = vec4(tone,sizeLight.y);
      }
    `,
    fragmentShader: `
      varying vec4 light;
      void main() {
        vec2 p = gl_PointCoord*2.-1.;
        gl_FragColor = vec4(light.rgb,light.a*exp(-7.*dot(p,p)));
      }
    `,
  });
  const dust = new Points(geometry, material);
  dust.frustumCulled = false;
  dust.renderOrder = 3;
  return { dust, centers, colors };
}
