"use client";
import styled from "styled-components";
import { KakaoLogin, Modal, Sub, TextButton } from "@/shared/ui";

const Privacy = styled.div`
  margin:var(--space-4) 0 var(--space-3);
  strong { font-size:var(--text-lg) }
`;

const More = styled.div`
  text-align:center; text-wrap:balance;
  button { width:100% }
`;

export function JoinModal({ open, next, onDismiss, onKakao }: {
  open: boolean; next: string; onDismiss: () => void; onKakao: () => void;
}) {
  return (
    <Modal open={open} title="잠깐! 아직 통계에 반영되지 않았어요" onDismiss={onDismiss}>
      <p>로그인하면 내 목소리를 통계에 반영해요.</p>
      <p>처음 한 번만 지역과 생년월일, 성별을 입력해요.</p>
      <Privacy>
        <p><strong>이름, 이메일, 전화번호는 받지 않아요.</strong></p>
        <Sub>의견은 암호화해 저장해요.</Sub>
      </Privacy>
      <KakaoLogin next={next} onClick={onKakao} />
      <More>
        <TextButton type="button" onClick={onDismiss}>더 둘러볼게요</TextButton>
        <Sub>로그인하면 30문항 성향 진단 결과도 저장할 수 있어요.</Sub>
      </More>
    </Modal>
  );
}
