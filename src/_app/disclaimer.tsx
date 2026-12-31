"use client";
import { usePathname } from "next/navigation";
import { DISCLAIMER } from "@/shared/config";

/** 의견 통계가 없는 성향 진단과 게시판에는 적지 않는다. */
export function Disclaimer() {
  return /^\/(leaning|board)(\/|$)/.test(usePathname()) ? null : <p>{DISCLAIMER}</p>;
}
