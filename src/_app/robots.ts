import type { MetadataRoute } from "next";
import { SEARCHABLE, SITE_URL } from "@/shared/config";

/** 시험판과 정식 공개 전에는 검색에 나오지 않게 한다. */
export default function robots(): MetadataRoute.Robots {
  if (!SEARCHABLE) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
