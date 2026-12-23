import type { Metadata } from "next";
import styled from "styled-components";
import { getIssue, getResults, listIssues } from "@/shared/api/index.server";
import { FEED, SITE_NAME, SITE_URL } from "@/shared/config";
import { Wide } from "@/shared/ui";
import { IssueView } from "@/widgets/issue-view";

const Label = styled.h1`
  font-size:var(--text-md); color:var(--sub); margin-bottom:var(--space-3);
`;

const description = "뭇소리에서 지금 다루는 정치 이슈를 살펴보고, 내 목소리를 더하고, 전국의 의견을 지도로 확인해요.";
export const metadata: Metadata = {
  description, alternates: { canonical: "/", types: FEED },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "ko_KR", description, url: "/", images: [{ url: "/og.png", width: 1200, height: 630 }] },
};

export default async function Home() {
  const issues = await listIssues();
  const issue = issues[0] && (await getIssue(issues[0].slug));
  return (
    <Wide>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, alternateName: "mutsori", url: SITE_URL, inLanguage: "ko" }) }} />
      <Label>지금 뭇소리에서 다루는 이슈</Label>
      {issue ? <IssueView home issue={issue} results={await getResults(issue)} related={issues.slice(1, 4)} /> : <p>아직 등록된 이슈가 없어요.</p>}
    </Wide>
  );
}
