"use client";
import { Button } from "@/shared/ui";
import { send } from "@/shared/api";

export function DemoLogin({ next }: { next: string }) {
  return <Button type="button" data-wide onClick={async () => { if ((await send("POST", "/api/auth/demo")).error === undefined) location.assign(next); }}>개발용으로 들어가기</Button>;
}
