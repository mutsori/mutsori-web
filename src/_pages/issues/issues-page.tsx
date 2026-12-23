import type { Metadata } from "next";
import { IssueList } from "./issue-list";
import { TopicChips } from "./topic-chips";
import { issueTitles, listIssues } from "@/shared/api/index.server";
import { Wide } from "@/shared/ui";

export async function generateMetadata(): Promise<Metadata> {
  const single = (await issueTitles()).length < 2;
  return { title: "모든 이슈", alternates: { canonical: "/issues" }, openGraph: { url: "/issues", images: ["/og.png"] }, ...(single && { robots: { index: false } }) };
}

export default async function Issues() {
  const issues = await listIssues();
  return <Wide><h1>모든 이슈</h1><TopicChips issues={issues} /><IssueList issues={issues} /></Wide>;
}
