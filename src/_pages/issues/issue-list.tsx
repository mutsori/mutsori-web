"use client";
import { useState } from "react";
import styled from "styled-components";
import { IssueCard, IssueCardList } from "@/entities/issue";
import { useMe } from "@/entities/me";
import type { IssueSummary } from "@/shared/api";
import { Field, Input, Select } from "@/shared/ui";

const Find = styled.div`
  display:flex; flex-wrap:wrap; gap:10px; margin-top:var(--space-3);
  & > :first-child { flex:1 1 220px }
  & > :last-child { flex:0 1 180px }
`;

const gap = (i: IssueSummary) => (i.share ? Math.abs(i.share.yes - i.share.no) : 101);
const SORTS: Record<string, (a: IssueSummary, b: IssueSummary) => number> = { new: () => 0, many: (a, b) => (b.n ?? 0) - (a.n ?? 0), close: (a, b) => gap(a) - gap(b) };

export function IssueList({ issues }: { issues: IssueSummary[] }) {
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("new");
  const { me } = useMe();
  const shown = issues.filter((i) => `${i.short_title} ${i.question}`.includes(term.trim())).sort(SORTS[sort]);
  return (
    <>
      <Find>
        <Field>이슈 찾기<Input type="search" value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
        <Select label="순서" value={sort} onChange={setSort} options={[{ value: "new", label: "최신순" }, { value: "many", label: "참여 많은 순" }, { value: "close", label: "의견 팽팽한 순" }]} />
      </Find>
      <IssueCardList>{shown.map((i) => <li key={i.id}><IssueCard issue={i} mine={me?.voices[i.id]} /></li>)}</IssueCardList>
      {shown.length === 0 && <p>찾는 이슈가 없어요. 다른 낱말이나 분야로 찾아보세요.</p>}
    </>
  );
}
