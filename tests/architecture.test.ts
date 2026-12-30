import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { expect, it } from "vitest";

/** 폴더 구조 규칙을 지키는지 봐요. 규칙은 CONTRIBUTING.md에 있어요. */
const ROOT = resolve(__dirname, "..");
const LAYERS = ["shared", "entities", "features", "widgets", "_pages", "_app"];
/** 조각 없이 바로 묶음(segment)으로 나뉘는 층 */
const UNSLICED = ["shared", "_app"];

const files = (dir: string): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
  const path = `${dir}/${entry.name}`;
  return entry.isDirectory() ? files(path) : /\.(ts|tsx|mjs)$/.test(entry.name) ? [path] : [];
});
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");
const imports = (file: string) => [...read(file).matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g)].map((m) => m[1]);
/** 가져오는 경로를 저장소 기준 경로로 바꿔요. 바깥 패키지는 null. */
const target = (file: string, spec: string) => {
  if (spec.startsWith("@/")) return `src/${spec.slice(2)}`;
  if (spec.startsWith("@mock/")) return `mock/${spec.slice(6)}`;
  if (spec.startsWith(".")) return relative(ROOT, resolve(ROOT, dirname(file), spec));
  return null;
};
const place = (path: string) => {
  const [, layer, slice, ...rest] = path.split("/");
  return { layer, slice, rest: rest.join("/") };
};

it("아래 층만 가져오고, 다른 조각은 공개 창구(index)로만 가져온다", () => {
  const broken: string[] = [];
  for (const file of files("src")) {
    const own = place(file);
    const client = /^\s*["']use client["']/.test(read(file));
    for (const spec of imports(file)) {
      const to = target(file, spec);
      if (!to) continue;
      const fail = (why: string) => broken.push(`${file} → ${spec}: ${why}`);
      if (to.startsWith("mock/")) {
        if (!file.startsWith("src/shared/api/")) fail("가상 구현은 shared/api로만 만난다");
        continue;
      }
      if (!to.startsWith("src/")) { fail("src 밖을 가져온다"); continue; }
      const dep = place(to);
      if (client && /index\.server$/.test(to)) fail("클라이언트 컴포넌트가 서버 전용 창구를 가져온다");
      if (LAYERS.indexOf(dep.layer) > LAYERS.indexOf(own.layer)) { fail("위층을 가져온다"); continue; }
      const sameSlice = dep.layer === own.layer && (UNSLICED.includes(own.layer) || dep.slice === own.slice);
      if (sameSlice) {
        if (!spec.startsWith(".") && !UNSLICED.includes(own.layer)) fail("같은 조각 안에서는 상대 경로를 쓴다");
        continue;
      }
      if (spec.startsWith(".")) { fail("다른 조각은 @/ 경로로 가져온다"); continue; }
      if (dep.layer === "shared") {
        if (dep.slice !== "lib" && !["", "index.server"].includes(dep.rest)) fail("shared 묶음은 index로 가져온다");
        continue;
      }
      if (dep.layer === own.layer) {
        if (!(own.layer === "entities" && dep.rest === `@x/${own.slice}`)) fail("같은 층의 다른 조각을 가져온다");
        continue;
      }
      if (!["", "index.server", "index.client"].includes(dep.rest)) fail("조각 안쪽 파일을 바로 가져온다");
    }
  }
  expect(broken).toEqual([]);
});

it("app 폴더는 주소만 정하고 화면과 API를 다시 내보내기만 한다", () => {
  const broken: string[] = [];
  for (const file of files("app")) {
    const code = read(file).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const statement of code.split(";").map((s) => s.trim()).filter(Boolean)) {
      if (statement === '"use client"') continue;
      if (/^export const (revalidate|dynamic|dynamicParams|generateStaticParams) = /.test(statement)) continue;
      if (/^export (\{[^}]*\}|\*) from "(@\/_pages\/[\w-]+|@\/_app(\/index\.client)?|@mock\/api)"$/.test(statement)) continue;
      broken.push(`${file}: ${statement}`);
    }
  }
  expect(broken).toEqual([]);
});

it("가상 구현은 화면 코드 가운데 설정, 작은 도구, 데이터 모양만 가져온다", () => {
  const broken: string[] = [];
  for (const file of files("mock")) {
    for (const spec of imports(file)) {
      const to = target(file, spec);
      if (!to?.startsWith("src/")) continue;
      if (!/^src\/(shared\/config(\/\w+)?|shared\/lib\/[\w-]+|entities\/[\w-]+\/model)$/.test(to)) broken.push(`${file} → ${spec}`);
    }
  }
  expect(broken).toEqual([]);
});

it("화면이 부르는 API 주소가 모두 있다", () => {
  // 주소 안의 번호 자리는 경로의 [id]와 코드의 ${issue}를 모두 *로 바꿔 견줘요.
  const routes = files("app/api").map((file) => `/${file.slice(4, -"/route.ts".length)}`.replace(/\[\w+\]/g, "*"));
  const called = files("src").flatMap((file) => [...read(file).matchAll(/["'`](\/api\/(?:[\w/-]|\$\{[\w.]+\})+)/g)].map((m) => `${file} → ${m[1].replace(/\$\{[\w.]+\}/g, "*")}`));
  // 카카오 로그인은 운영 서버에만 있고, 가상 실행에서는 단추가 보이지 않아요.
  expect(called.filter((call) => !routes.includes(call.split(" → ")[1]) && !call.endsWith("/api/auth/kakao"))).toEqual([]);
});
