import { expect, it } from "vitest";
import { GUARD_MS, strayTap } from "@/_pages/leaning/tap-guard";
import { birthDateProblem, validBirthDate } from "@/shared/lib/age";

it("문항이 바뀐 직후의 누름만 넘기고 키보드와 늦은 누름은 받는다", () => {
  expect(strayTap(1000, 1000, 1)).toBe(true);
  expect(strayTap(1000, 1200, 1)).toBe(true);
  expect(strayTap(1000, 1000 + GUARD_MS - 1, 2)).toBe(true);
  expect(strayTap(1000, 1000 + GUARD_MS, 1)).toBe(false);
  expect(strayTap(1000, 1050, 0)).toBe(false);
  expect(strayTap(0, 5, 0)).toBe(false);
  expect(strayTap(0, 5000, 1)).toBe(false);
});

it("생년월일을 저장할 수 없는 이유를 구분해 알려 준다", () => {
  const day = "2026-12-23";
  expect(birthDateProblem("", day)).toBe("생년월일을 숫자 8자리로 입력해 주세요.");
  expect(birthDateProblem("1990ab03", day)).toBe("생년월일을 숫자 8자리로 입력해 주세요.");
  expect(birthDateProblem("199003", day)).toBe("생년월일을 숫자 8자리로 입력해 주세요.");
  expect(birthDateProblem("1990-13-40", day)).toBe("달력에 없는 날짜예요. 생년월일을 확인해 주세요.");
  expect(birthDateProblem("2023-02-29", day)).toBe("달력에 없는 날짜예요. 생년월일을 확인해 주세요.");
  expect(birthDateProblem("2015-01-01", day)).toBe("만 14세부터 저장할 수 있어요.");
  expect(birthDateProblem("2012-12-24", day)).toBe("만 14세부터 저장할 수 있어요.");
  expect(birthDateProblem("2012-12-23", day)).toBe("");
  expect(birthDateProblem("2027-01-01", day)).toBe("생년월일을 확인해 주세요.");
  expect(birthDateProblem("1900-01-01", day)).toBe("생년월일을 확인해 주세요.");
  expect(birthDateProblem("1990-03-15", day)).toBe("");
});

it("이유가 없을 때만 저장할 수 있는 생년월일이다", () => {
  for (const birth of ["1990-03-15", "2012-12-23", "2015-01-01", "1990-13-40", "", "1900-01-01"])
    expect(validBirthDate(birth, "2026-12-23")).toBe(birthDateProblem(birth, "2026-12-23") === "");
});
