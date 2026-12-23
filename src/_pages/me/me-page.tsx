import type { Metadata } from "next";
import { Narrow, Stack } from "@/shared/ui";
import { Account } from "./account";

export const metadata: Metadata = { title: "내 프로필", robots: { index: false } };

export default function MePage() {
  return <Narrow><Stack><Account /></Stack></Narrow>;
}
