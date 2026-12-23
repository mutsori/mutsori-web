import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../src/_app/globals.css", import.meta.url), "utf8");
const colors = new Map([...css.matchAll(/--([\w-]+): light-dark\(#(\w+), #(\w+)\)/g)]
  .map(([, name, light, dark]) => [name, [light, dark]]));
const onNo = css.match(/--on-no: #(\w+)/)![1];
colors.set("on-no", [onNo, onNo]);

function luminance(hex: string) {
  const [r, g, b] = hex.match(/../g)!.map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const [index, theme] of ["라이트", "다크"].entries()) {
  function check(background: string, foregrounds: string[], minimum: number) {
    const a = luminance(colors.get(background)![index]);
    for (const token of foregrounds) {
      const b = luminance(colors.get(token)![index]);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      expect(ratio, `${background} / ${token}`).toBeGreaterThanOrEqual(minimum);
    }
  }

  it(`${theme} 본문과 선택한 버튼의 글자가 배경과 구분된다`, () => {
    for (const bg of ["surface", "soft"]) check(bg, ["ink", "sub", "error", "left", "right", "unsure"], 4.5);
    check("surface", ["yes"], 4.5);
    check("no", ["on-no"], 4.5);
    check("selected", ["on-selected"], 4.5);
    check("banner", ["banner-text"], 4.5);
  });

  it(`${theme} 지도 다섯 구간과 비공개 지역, 막대의 경계가 구분된다`, () => {
    check("boundary", ["map-no", "no-light", "map-center", "yes-light", "yes"], 3);
    check("boundary", ["left-light", "leaning-center", "right-light"], 3);
    check("surface", ["left", "right", "field", "yes", "no"], 3);
    check("hidden-edge", ["surface", "map-bg"], 3);
    check("soft", ["left", "center", "right"], 3);
    check("score", ["left", "right"], 3);
    check("line", ["yes", index === 0 ? "boundary" : "no"], 3);
  });
}
