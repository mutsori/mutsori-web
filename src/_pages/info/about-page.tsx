import type { Metadata } from "next";
import { FEED, FRONTEND_REPO_URL, SITE_NAME } from "@/shared/config";
import styled from "styled-components";
import { ButtonLink, Narrow, Prose, TextLink } from "@/shared/ui";

const Links = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-5); margin-top:var(--space-4);
`;

const title = "뭇소리 소개";
const description = "나서기 망설여져 삼켰던 작은 목소리까지 듣고 싶어 만든 뭇소리의 이야기와 의견을 세는 방법, 함께 고치는 방법을 알아보세요.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/about", types: FEED },
  openGraph: { title, description, url: "/about", siteName: SITE_NAME, locale: "ko_KR", type: "website", images: ["/og.png"] },
};

export default function About() {
  return (
    <Narrow><Prose>
      <h1>작은 목소리까지 듣고 싶어서 만들었어요</h1>
      <p>하고 싶은 말은 있는데 나서기는 망설여질 때가 있어요. 말을 꺼냈다가 다툴까 봐, 내 생각이 별것 아닌 것 같아서, 그냥 쑥스러워서 넘어가기도 해요.</p>
      <p>무작위 여론조사는 사람을 골라 찾아가 물어요. 연락이 오지 않으면 답할 기회도 없어요. 뭇소리는 반대로 문을 열어 두고 기다려요. 말하고 싶은 때에 누구나 들어와 조용히 한마디 남길 수 있어요.</p>
      <p>큰 소리만이 아니라 소심해서 삼켰던 작은 소리까지 모아, 사람들의 생각을 있는 그대로 들어 보고 싶어요. 그래서 이름도 ‘여러 사람의 소리’라는 뜻의 뭇소리예요.</p>

      <h2>어떻게 목소리를 내나요?</h2>
      <p>정치 현안마다 찬성, 반대, 잘 모르겠음 중 하나를 골라요. 아직 모르겠다는 것도 하나의 목소리예요. 누가 무엇을 골랐는지는 공개하지 않고, 지역과 정치 성향별로 모은 결과만 보여줘요.</p>
      <p>로그인하고 사는 지역을 알려 주면 참여할 수 있어요. 마음이 바뀌면 언제든 다시 골라도 돼요. 이슈마다 계정 하나당 마지막 선택만 세요.</p>
      <p>전체, 성향별, 지역별 결과를 1명부터 보여줘요. 누구의 의견인지는 표시하지 않아요.</p>

      <h2>결과를 볼 때 무엇을 고려해야 하나요?</h2>
      <p>여론조사를 대신하지는 않아요. 스스로 찾아온 사람들의 의견이라 전체 국민의 여론과 다를 수 있어요. 사는 지역은 참여자가 직접 골라요. 카카오 로그인만으로는 국적이나 한 사람이 여러 계정을 쓰는지 확인할 수 없어요. 여러 계정을 쓴 것으로 보이면 의견을 결과에서 빼 둘 수 있어요.</p>

      <h2>무엇을 저장하나요?</h2>
      <p>카카오 회원번호와 기기·접속 정보는 되돌릴 수 없게 바꿔 저장해요. 주소는 기기에서 지역으로 바꿔 지역만 저장해요. 이슈별 의견도 저장해요. 정치 성향과 진단 결과, 분야별 점수는 따로 동의할 때만 저장해요.</p>
      <TextLink href="/privacy">개인정보 처리와 삭제 방법 보기</TextLink>

      <h2 id="together">함께 고쳐 주세요</h2>
      <p>화면을 만드는 코드는 누구나 볼 수 있게 공개해요. 의견을 모아 계산하는 서버 코드와 참여 기록은 공개하지 않아요.</p>
      {FRONTEND_REPO_URL ? (
        <>
          <ul>
            <li>불편한 점이나 바라는 점이 있으면 GitHub <b>이슈</b>로 남겨 주세요. 코드를 몰라도 괜찮아요.</li>
            <li>직접 고쳐 보고 싶다면 <b>PR</b>로 보내 주세요. 만든 사람이 확인하고 반영해요.</li>
          </ul>
          <p>GitHub 계정이 필요하고, 쓴 글과 계정 이름이 모두에게 보여요. 찬반 의견이나 개인정보는 적지 말아 주세요.</p>
          <Links>
            <ButtonLink href={`${FRONTEND_REPO_URL}/issues/new/choose`}>이슈로 의견 남기기</ButtonLink>
            <TextLink href={`${FRONTEND_REPO_URL}/blob/main/CONTRIBUTING.md`}>PR 보내는 방법</TextLink>
            <TextLink href={FRONTEND_REPO_URL}>GitHub 저장소 보기</TextLink>
          </Links>
        </>
      ) : <p>저장소를 준비하고 있어요. 공개하면 여기에 링크를 올릴게요.</p>}
      <p><TextLink href="/notices.txt">지도와 글꼴의 출처와 이용 조건</TextLink></p>
    </Prose></Narrow>
  );
}
