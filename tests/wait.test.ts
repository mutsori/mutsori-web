import { expect, it } from "vitest";
import { waitText } from "@/shared/lib/wait";

it("요청 한도 문장의 초를 줄이고 끝나면 다시 할 수 있다고 알린다", () => {
  const text = "너무 자주 요청했어요. 55초 뒤에 다시 시도해 주세요.";
  expect(waitText(text, 9)).toBe("너무 자주 요청했어요. 9초 뒤에 다시 시도해 주세요.");
  expect(waitText(text, 0)).toBe("이제 다시 시도할 수 있어요.");
});
