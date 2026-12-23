import type { MetadataRoute } from "next";
import { hasGuide } from "@/entities/issue";
import { sitemapIssues } from "@/shared/api/index.server";
import { SITE_URL } from "@/shared/config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const issues = await sitemapIssues();
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/about` },
    // 이슈가 하나뿐이면 목록과 분야 화면은 같은 내용이라 뺀다.
    ...(issues.length > 1 ? [`${SITE_URL}/issues`, ...new Set(issues.map((i) => `${SITE_URL}/topics/${i.topic}`))].map((url) => ({ url })) : []),
    ...issues.filter(hasGuide).map((i) => ({ url: `${SITE_URL}/issues/${i.slug}/guide`, lastModified: i.updated_at })),
    ...issues.map((i) => ({ url: `${SITE_URL}/issues/${i.slug}`, lastModified: i.updated_at, images: [`${SITE_URL}/issues/${i.slug}/og.png?v=${i.updated_at.getTime()}`] })),
  ];
}
