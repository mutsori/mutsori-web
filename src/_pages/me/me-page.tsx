import type { Metadata } from "next";
import { Wide, Stack } from "@/shared/ui";
import { Account } from "./account";

export const metadata: Metadata = { title: "내 프로필", robots: { index: false } };

export default function MePage() {
  return <Wide><Stack><Account /></Stack></Wide>;
}
