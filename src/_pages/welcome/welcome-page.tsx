import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Steps } from "./steps";
import { currentUser, profileOf } from "@/shared/api/index.server";
import { safeNext } from "@/shared/lib/safe-next";
import { Narrow } from "@/shared/ui";

export const metadata: Metadata = { title: "사는 지역", robots: { index: false } };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string; change?: string }> }) {
  const { next: to, change } = await searchParams;
  const next = safeNext(to);
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const profile = await profileOf(user.id);
  // 프로필의 ‘지역 바꾸기’(change=1)로 왔거나 필요한 것을 다 저장한 사람은 지역만 바꾼다.
  const only = profile && (profile.demographics || change === "1");
  return <Narrow data-slim><Steps next={next} current={only ? profile.district : undefined} start={profile ? 2 : 1} /></Narrow>;
}
