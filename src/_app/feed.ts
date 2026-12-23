import { feedIssues } from "@/shared/api/index.server";
import { DISCLAIMER, SITE_NAME, SITE_URL } from "@/shared/config";

const escape = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET() {
  const issues = await feedIssues();
  const items = issues.map((i) => {
    const url = `${SITE_URL}/issues/${i.slug}`;
    return `<item><title>${escape(i.question)}</title><link>${url}</link><guid>${url}</guid><pubDate>${i.published_at.toUTCString()}</pubDate><description>${escape(i.background)}</description></item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${SITE_NAME}</title><link>${SITE_URL}</link><description>${escape(DISCLAIMER)}</description><language>ko</language>${items.join("")}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
