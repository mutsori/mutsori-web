import {
  AdditiveBlending, Data3DTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4,
  RedFormat, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3,
} from "three";
import { armAngle } from "./layout";

/** 잡음의 격자만 저장한다. 카메라에서 본 성운의 앞면부터 뒷면까지 밀도를 적분한다. */
export function nebulae(phone: boolean) {
  const side = 48, voxels = new Uint8Array(side ** 3);
  let seed = 42;
  for (let i = 0; i < voxels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    voxels[i] = seed >>> 24;
  }
  const noise = new Data3DTexture(voxels, side, side, side);
  noise.format = RedFormat;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.needsUpdate = true;
  const perArm = 18, count = 3 * perArm;
  const shape = new SphereGeometry(1, 10, 7);
  const emission = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
  shape.setAttribute("emission", emission);
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { fogMap3d: { value: noise }, fade: { value: 1 }, steps: { value: phone ? 5 : 8 } },
    vertexShader: `
      attribute vec3 emission;
      varying vec3 entry, eye, light;
      varying mat3 basis;
      varying vec3 origin;
      void main() {
        basis = mat3(instanceMatrix);
        origin = instanceMatrix[3].xyz;
        eye = inverse(basis) * (cameraPosition - origin);
        entry = position;
        light = emission;
        gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform highp sampler3D fogMap3d;
      uniform float fade;
      uniform int steps;
      varying vec3 entry, eye, light;
      varying mat3 basis;
      varying vec3 origin;
      float density(vec3 p) {
        vec3 uv = p * .43;
        return texture(fogMap3d, uv).r * .55 +
               texture(fogMap3d, uv * 2.63).r * .29 +
               texture(fogMap3d, uv * 6.74).r * .16;
      }
      void main() {
        vec3 ray = normalize(entry-eye);
        float chord = max(0.,-2. * dot(entry,ray));
        vec3 stride = ray * chord / float(steps);
        vec3 p = entry + stride * .5;
        float sum = 0.;
        for (int i = 0; i < steps; i++) {
          vec3 world = origin + basis * p;
          float d = density(world);
          float gas = smoothstep(.39,.73,d) * (1. - smoothstep(.24,1.,dot(p,p)));
          float shade = texture(fogMap3d, (world - normalize(world) * .028) * .43).r;
          sum += gas * (.43 + 1.7 * max(0.,d-shade));
          p += stride;
        }
        gl_FragColor = vec4(light, fade * chord * sum / float(steps));
      }
    `,
  });
  const clouds = new InstancedMesh(shape, material, count);
  const matrix = new Matrix4(), scale = new Vector3();
  for (let i = 0; i < count; i++) {
    const arm = i % 3, t = Math.floor(i / 3) / perArm;
    const r = 0.22 + 0.93 * t, a = armAngle(arm, r);
    const y = Math.sin(6.2 * r + arm) * 0.035 + Math.sin(i * 247) * 0.033;
    // 길쭉한 덩어리의 장축은 팔의 접선, 짧은 축은 은하면에 수직이다.
    matrix.makeRotationY(-a - 1.18).scale(scale.set(0.24, 0.096 + 0.048 * Math.cos(i * 23), 0.13));
    matrix.setPosition(Math.cos(a) * r, y, Math.sin(a) * r);
    clouds.setMatrixAt(i, matrix);
    const k = (0.78 + 0.22 * Math.sin(i * 32)) * Math.min(1, (1.2 - r) * 4);
    if (Math.sin(43 * r + arm * 4) > 0.76 && r > 0.49) emission.setXYZ(i, k * 0.84, k * 0.34, k * 0.49);
    else emission.setXYZ(i, k * 0.33, k * 0.52, k * 0.84);
  }
  clouds.renderOrder = 2;
  return { clouds, noise };
}
