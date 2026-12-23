import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import styled from "styled-components";
import { ResidenceForm } from "./residence-form";
import { currentUser, residenceOf } from "@/shared/api/index.server";
import { safeNext } from "@/shared/lib/safe-next";
import { Narrow, Stack } from "@/shared/ui";

const Back = styled(Link)`
  display:inline-flex; gap:10px; align-items:center; min-height:var(--tap); margin-bottom:var(--space-1);
  font-size:var(--text-md); font-weight:500; text-decoration:none;
  span { font-size:var(--text-xl) }
  &:hover { text-decoration:underline }
`;

export const metadata: Metadata = { title: "거주지", robots: { index: false } };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return (
    <Narrow data-slim><Stack>
      <div>
        <Back href={next}><span aria-hidden>←</span> 돌아가기</Back>
        <h1>어디에 살고 있나요?</h1>
        <p style={{ marginTop: 8 }}>목소리를 지역별로 모아 보여 주려고 한 번만 물어요. 읍·면·동까지만 고르고 도로명이나 건물 이름, 동·호수는 입력하지 마세요.</p>
      </div>
      <ResidenceForm next={next} current={await residenceOf(user.id)} />
    </Stack></Narrow>
  );
}
