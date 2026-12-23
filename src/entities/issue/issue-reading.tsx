import styled, { css } from "styled-components";
import type { Issue } from "@/shared/api";
import { Disclosure, subText } from "@/shared/ui";

/** 길게 읽는 설명 문단. 관리자가 넣은 줄바꿈을 그대로 보여준다. */
const longText = css`
  max-width:46rem; line-height:1.75; white-space:pre-line;
`;

/** 이슈의 질문. 홈에서는 as="h2"로 쓴다. */
export const IssueQuestion = styled.h1`
  font-size:var(--text-question); line-height:1.35; text-wrap:balance; letter-spacing:-.03em;
  a { text-decoration:none }
`;

/** 이슈의 배경 설명. */
export const IssueLead = styled.p`
  ${longText}
  margin:var(--space-3) 0 18px; text-wrap:pretty; color:var(--sub);
`;

const Reading = styled.div`
  margin-top:26px;
  details, li { border-bottom:1px solid var(--line) }
  summary h3, summary h2 { display:inline; font-size:var(--text-base); font-weight:500 }
  details p { ${longText} padding-bottom:18px; color:var(--sub) }
  ul { padding:0; list-style:none; margin-bottom:14px }
  a { display:inline-block; padding:var(--space-3) 0; text-underline-offset:4px; font-size:var(--text-md) }
  & > p { ${subText} margin-top:14px }
`;

export function IssueReading({ issue }: { issue: Issue }) {
  return (
    <Reading>
      {issue.sections.length > 0 && (
        <section>
          <h2>쟁점과 절차</h2>
          {issue.sections.map((s) => (
            <Disclosure key={s.title}>
              <summary><h3>{s.title}</h3></summary>
              <p>{s.body}</p>
            </Disclosure>
          ))}
        </section>
      )}
      {issue.sources.length > 0 && (
        <Disclosure>
          <summary><h2>출처 {issue.sources.length}개 보기</h2></summary>
          <ul>{issue.sources.map((s) => <li key={s.url}><a href={s.url} rel="noopener">{s.title}</a></li>)}</ul>
        </Disclosure>
      )}
      <p><time dateTime={issue.updated_at.toISOString()}>{issue.updated_at.toLocaleDateString("ko-KR", { dateStyle: "long", timeZone: "Asia/Seoul" })}</time>에 마지막으로 고쳤어요.</p>
    </Reading>
  );
}
