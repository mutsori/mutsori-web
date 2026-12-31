"use client";
import { useEffect } from "react";
import styled from "styled-components";
import { IssuePath, useGroup, useOpenedThread } from "@/entities/board";
import { ThreadView, type Inline } from "@/features/board-thread";
import { Button, Sub, TextButton } from "@/shared/ui";

/* 받는 동안에도 자리를 잡아 아래가 밀리지 않는다. */
const Wait = styled.div`
  display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-3); min-height:20rem;
  h2 { font-size:var(--text-xl) }
`;
const Back = styled.p`
  margin-bottom:var(--space-2);
`;
const Head = styled.div`
  margin:var(--space-2) 0 var(--space-4); padding:var(--space-4); border-radius:var(--radius-panel); background:var(--wash);
  h2 { font-size:var(--text-xl); line-height:1.45; overflow-wrap:anywhere; text-wrap:balance }
  p { margin-top:var(--space-1) }
  b { font-variant-numeric:tabular-nums }
`;

function Notice({ title, back }: { title: string; back: () => void }) {
  return <Wait><Back><TextButton type="button" data-back onClick={back}>← 목록으로</TextButton></Back><h2>{title}</h2><Button type="button" onClick={back}>다른 글 보기</Button></Wait>;
}

/** 목록 자리에서 연 글 하나. 서버 화면이 준 값이 없어 한 번 받은 뒤 글 화면과 같은 부품으로 그린다. */
export function OpenedThread({ id, inline, embedded }: { id: string; inline: Inline; embedded?: boolean }) {
  const { thread, gone, failed } = useOpenedThread(id);
  // 받는 동안의 돌아가기 버튼이 글의 것으로 바뀌면 초점을 잃는다. 잃었을 때만 다시 준다.
  const ready = !!thread;
  useEffect(() => {
    if (ready && !embedded && document.activeElement === document.body) document.querySelector<HTMLElement>("[data-back]")?.focus({ preventScroll: true });
  }, [ready, embedded]);
  if (thread) return <ThreadView id={id} rendered={thread} inline={embedded ? undefined : inline} embedded={embedded} />;
  if (embedded) return gone || failed ? null : <Wait style={{ minHeight: "8rem" }}><Sub>글을 불러오고 있어요.</Sub></Wait>;
  if (gone) return <Notice title="지워진 글이에요" back={inline.back} />;
  if (failed) return <Notice title="글을 불러오지 못했어요" back={inline.back} />;
  return <Wait><Back><TextButton type="button" data-back onClick={inline.back}>← 목록으로</TextButton></Back><Sub>글을 불러오고 있어요.</Sub></Wait>;
}

/**
 * 관리자가 합친 묶음. 묶은 질문 아래에 원글이 이어진다. 공감은 원글에서만 누르고,
 * 위의 수는 원글에 공감한 서로 다른 사람 수라 두 글에 모두 공감해도 한 번만 센다.
 */
export function OpenedGroup({ id, inline }: { id: string; inline: Inline }) {
  const { group, gone, failed } = useGroup(id);
  if (gone) return <Notice title="합쳤던 글이 다시 나뉘었어요" back={inline.back} />;
  if (failed) return <Notice title="글을 불러오지 못했어요" back={inline.back} />;
  return (
    <>
      <Back><TextButton type="button" data-back onClick={inline.back}>← 목록으로</TextButton></Back>
      {!group ? <Wait><Sub>글을 불러오고 있어요.</Sub></Wait> : (
        <>
          <Head>
            <h2>{group.question}</h2>
            <p><b>공감 {group.likes.toLocaleString("ko-KR")}명</b> · 원글 {group.posts.length}개</p>
            <Sub>비슷한 글이 모인 이슈 티켓이에요. 여러 글에 공감해도 한 번만 세요.</Sub>
            <IssuePath likes={group.likes} issue={group.issue} />
          </Head>
          {group.posts.map((post) => <OpenedThread key={post} id={post} inline={inline} embedded />)}
        </>
      )}
    </>
  );
}
