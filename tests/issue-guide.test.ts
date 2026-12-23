import { describe, expect, it } from "vitest";
import { hasGuide, issueIntro } from "@/entities/issue";

describe("이슈 안내", () => {
  it("첫 문장이 길면 일부만 잘라 보여주지 않는다", () => {
    expect(issueIntro("가".repeat(999) + ".")).toBe("");
    expect(issueIntro("첫 문장이에요.\n" + "가".repeat(980))).toBe("첫 문장이에요.");
    expect(issueIntro("마침표가 없는 문장")).toBe("");
  });

  it("배경과 양쪽 근거가 모두 있을 때만 상세 주소를 연다", () => {
    const full = { background: "배경", point_for: "찬성", point_against: "반대" };
    expect(hasGuide(full)).toBe(true);
    for (const key of Object.keys(full)) expect(hasGuide({ ...full, [key]: "  " })).toBe(false);
  });
});
