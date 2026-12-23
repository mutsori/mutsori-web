import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import styled from "styled-components";
import { IssueLead, IssueQuestion, IssueReading } from "@/entities/issue";
import { FEED, SITE_NAME, SITE_URL } from "@/shared/config";
import { hasGuide, issueIntro } from "@/entities/issue";
import { getIssue } from "@/shared/api/index.server";
import { TOPICS } from "@/shared/config";
import { buttonStyle, media } from "@/shared/ui";

const Article = styled.article`
  max-width:54rem; margin:auto; padding:var(--space-2) var(--space-4) var(--space-8); overflow-wrap:anywhere;
  ${media.desktop} { padding:var(--space-5) var(--space-8) 48px }
`;
const Back = styled(Link)`
  display:inline-flex; gap:10px; align-items:center; min-height:var(--tap); margin-bottom:var(--space-3);
  font-size:var(--text-md); font-weight:500; text-decoration:none;
  span { font-size:var(--text-xl) }
  &:hover { text-decoration:underline }
`;
/** 찬성과 반대 근거를 같은 크기로 나란히 둔다. 좁은 화면에서는 위아래로 놓는다. */
const Points = styled.div`
  display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); gap:18px 36px; padding:var(--space-5); background:var(--soft); border-radius:14px;
  h2 { display:flex; align-items:center; gap:var(--space-2); font-size:var(--text-base); margin-bottom:5px }
  h2::before { content:""; flex:none; width:1.25em; height:4px; background:var(--yes) }
  [data-against] h2::before { background:var(--no) }
  p { line-height:1.65; text-wrap:pretty }
  ${media.phone} {
    padding:14px; gap:var(--space-3); font-size:var(--text-md);
    [data-against] { padding-top:var(--space-3); border-top:1px solid var(--line) }
  }
`;
const Speak = styled(Link)`
  ${buttonStyle}
  margin-top:22px;
  ${media.phone} { width:100% }
`;

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  const issue = await getIssue(slug);
  if (!issue || !hasGuide(issue)) notFound();
  const path = `/issues/${issue.slug}`;
  const title = `${issue.short_title} 배경과 찬반 근거`;
  const schedule = issue.sections.some((s) => s.title.includes("일정"));
  const description = [issueIntro(issue.background), `${issue.short_title}에 찬성하고 반대하는 이유${schedule ? "와 일정을" : "를"} 출처와 함께 살펴봐요.`].filter(Boolean).join(" ");
  return { issue, path, title, description };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { issue, path, title, description } = await load((await params).slug);
  const url = `${path}/guide`;
  const image = { url: `${path}/og.png?v=${issue.updated_at.getTime()}`, width: 1200, height: 630, alt: issue.question };
  return {
    title, description, alternates: { canonical: url, types: FEED },
    openGraph: { type: "article", title, description, url, siteName: SITE_NAME, locale: "ko_KR", images: [image], publishedTime: issue.published_at?.toISOString(), modifiedTime: issue.updated_at.toISOString() },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    ...(issue.is_example && { robots: { index: false } }),
  };
}

export default async function GuidePage({ params }: Props) {
  const { issue, path, title, description } = await load((await params).slug);
  const url = `${SITE_URL}${path}/guide`;
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Article", "@id": url, url, mainEntityOfPage: url,
    headline: title, description, articleSection: TOPICS[issue.topic], inLanguage: "ko",
    image: `${SITE_URL}${path}/og.png?v=${issue.updated_at.getTime()}`,
    datePublished: issue.published_at, dateModified: issue.updated_at, citation: issue.sources.map((s) => s.url),
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };
  return (
    <Article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Back href={path}><span aria-hidden>←</span> 의견 화면으로</Back>
      <IssueQuestion>{title}</IssueQuestion>
      <IssueLead>{issue.background}</IssueLead>
      <Points>
        <section><h2>찬성 쪽 근거</h2><p>{issue.point_for}</p></section>
        <section data-against><h2>반대 쪽 근거</h2><p>{issue.point_against}</p></section>
      </Points>
      <IssueReading issue={issue} />
      <Speak data-variant="solid" href={path}>목소리 내기 <span aria-hidden>→</span></Speak>
    </Article>
  );
}
