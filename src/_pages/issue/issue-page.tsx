import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FEED, SITE_NAME, SITE_URL } from "@/shared/config";
import { hasGuide } from "@/entities/issue";
import { getIssue, getResults, getTrend, listIssues } from "@/shared/api/index.server";
import { TOPICS } from "@/shared/config";
import { Wide } from "@/shared/ui";
import { IssueView } from "@/widgets/issue-view";

type Props = { params: Promise<{ slug: string }> };
const load = cache(getIssue);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const issue = await load((await params).slug);
  if (!issue) return {};
  const url = `/issues/${issue.slug}`;
  const description = `${issue.question} 찬성, 반대, 잘 모르겠음으로 목소리를 내고 지역별 지도와 성향별 찬반을 확인해요.`;
  const image = { url: `${url}/og.png?v=${issue.updated_at.getTime()}`, width: 1200, height: 630, alt: `${issue.question} 1 찬성, 2 반대, 3 잘 모르겠음` };
  return {
    // 사람들이 검색하는 말을 앞에 둔다. 공유할 때는 질문만 보인다.
    title: `${issue.short_title} 찬반 현황과 지도`, description, alternates: { canonical: url, types: FEED },
    openGraph: { type: "website", title: issue.question, description, url, siteName: SITE_NAME, locale: "ko_KR", images: [image] },
    twitter: { card: "summary_large_image", title: issue.question, description, images: [image] },
    ...(issue.is_example && { robots: { index: false } }),
  };
}

export default async function IssuePage({ params }: Props) {
  const issue = await load((await params).slug);
  if (!issue) notFound();
  const [results, issues] = await Promise.all([getResults(issue), listIssues()]);
  // 지금 비공개면 지난 기록의 인원과 비율도 브라우저로 보내지 않는다.
  const trend = results.share ? await getTrend(issue.id, results) : [];
  const others = issues.filter((i) => i.id !== issue.id);
  const related = [...others.filter((i) => i.topic === issue.topic), ...others.filter((i) => i.topic !== issue.topic)].slice(0, 3);
  const url = `${SITE_URL}/issues/${issue.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": url, url, name: `${issue.short_title} 찬반 현황과 지도`,
        description: issue.question, inLanguage: "ko", isPartOf: { "@type": "WebSite", url: SITE_URL },
        ...(hasGuide(issue) && { relatedLink: `${url}/guide` }),
      },
      { "@type": "BreadcrumbList", itemListElement: [
        { name: SITE_NAME, item: SITE_URL },
        // 이슈가 하나뿐이면 목록과 분야 화면은 검색에 내보내지 않는다.
        ...(others.length ? [{ name: "모든 이슈", item: `${SITE_URL}/issues` }, { name: TOPICS[issue.topic], item: `${SITE_URL}/topics/${issue.topic}` }] : []),
        { name: issue.short_title, item: url },
      ].map((item, k) => ({ "@type": "ListItem", position: k + 1, ...item })) },
    ],
  };
  return (
    <Wide>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <IssueView issue={issue} results={results} trend={trend} related={related} />
    </Wide>
  );
}
