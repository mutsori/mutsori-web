import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IssueList } from "./issue-list";
import { TopicChips } from "./topic-chips";
import { issueTitles, listIssues } from "@/shared/api/index.server";
import { isTopic, TOPIC_KEYS, TOPICS } from "@/shared/config";
import { Wide } from "@/shared/ui";

export const generateStaticParams = () => TOPIC_KEYS.map((topic) => ({ topic }));
type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  if (!isTopic(topic)) return {};
  const issues = await issueTitles();
  const thin = issues.length < 2 || !issues.some((i) => i.topic === topic && !i.is_example);
  return {
    title: `${TOPICS[topic]} 이슈`, alternates: { canonical: `/topics/${topic}` }, openGraph: { url: `/topics/${topic}`, images: ["/og.png"] },
    ...(thin && { robots: { index: false } }),
  };
}

export default async function TopicPage({ params }: Props) {
  const { topic } = await params;
  if (!isTopic(topic)) notFound();
  const issues = await listIssues();
  return <Wide><h1>{TOPICS[topic]} 이슈</h1><TopicChips issues={issues} current={topic} /><IssueList issues={issues.filter((i) => i.topic === topic)} /></Wide>;
}
