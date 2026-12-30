import type { Metadata } from "next";
import styled from "styled-components";
import { getIssue, getResults, listIssues } from "@/shared/api/index.server";
import { FEED, LEAD_ISSUE, SITE_NAME, SITE_URL } from "@/shared/config";
import { Wide } from "@/shared/ui";
import { IssueView } from "@/widgets/issue-view";

/** 이슈가 있으면 그 질문이 h1이라 이 줄은 p로 쓴다. 어느 쪽이든 같은 모양이도록 제목의 굵기와 줄 간격을 직접 적는다. */
const Label = styled.h1`
  font-size:var(--text-md); font-weight:700; line-height:1.32; text-wrap:balance; color:var(--sub); margin-bottom:var(--space-3);
`;

const LABEL = "지금 뭇소리에서 다루는 이슈";
const description = "뭇소리에서 지금 다루는 정치 이슈를 살펴보고, 내 목소리를 더하고, 전국의 의견을 지도로 확인해요.";
export const metadata: Metadata = {
  description, alternates: { canonical: "/", types: FEED },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "ko_KR", description, url: "/", images: [{ url: "/og.png", width: 1200, height: 630 }] },
};

export default async function Home() {
  const issues = await listIssues();
  const lead = issues.find((i) => i.slug === LEAD_ISSUE) ?? issues[0];
  const issue = lead && (await getIssue(lead.slug));
  return (
    <Wide>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, alternateName: "mutsori", url: SITE_URL, inLanguage: "ko" }) }} />
      {issue
        ? <IssueView home lead={<Label as="p">{LABEL}</Label>} issue={issue} results={await getResults(issue)} related={issues.filter((i) => i !== lead).slice(0, 3)} />
        : <><Label>{LABEL}</Label><p>아직 등록된 이슈가 없어요.</p></>}
    </Wide>
  );
}
