# 제3자 고지와 자료 출처

[이용 조건](../LICENSE)은 뭇소리가 쓴 코드에만 적용돼요. 아래는 만든 곳이 따로 있고 각자의 조건을 따라요.

| 무엇 | 어디에 있나요 | 만든 곳과 조건 |
|---|---|---|
| 선거구 지도 | `public/map.json`, `src/entities/district/districts.json` | [오마이뉴스 22대 총선 선거구 지도](https://github.com/OhmyNews/2024_22_elec_map)를 줄이고 광주와 전남을 합쳐 가공했어요. MIT, [원문](OhmyNews-MIT.txt). 경계의 원자료 출처는 오마이뉴스 저장소의 안내를 따라요. |
| 글꼴 IBM Plex Sans KR | `assets/fonts/`, npm 패키지 `@fontsource/ibm-plex-sans-kr` | IBM Corp. SIL Open Font License 1.1, [원문](IBM-Plex-Sans-KR-OFL.txt)과 [IBM Plex 원문](IBM-Plex-OFL.txt). 글꼴만 따로 팔 수 없고, 고친 글꼴에 Plex라는 이름을 쓸 수 없어요. |
| 동네와 선거구 자료 | `public/neighborhoods.json` | [공직선거법 별표 1 국회의원지역선거구구역표](https://www.law.go.kr/LSW/flDownload.do?gubun=&flSeq=163859119&bylClsCd=110201)(2026-04-22 개정)와 행정안전부 행정동 및 관할구역 코드([2026-10-30 기준](https://www.mois.go.kr/frt/bbs/type001/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000052&nttId=130674), [2024-02-01 기준](https://www.mois.go.kr/frt/bbs/type001/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000052&nttId=106692))를 뭇소리가 맞춰 만든 표예요. 행정구역 코드의 이용 조건은 [공공데이터포털](https://www.data.go.kr/data/15095148/fileData.do)에 적힌 것을 따라요. |
| 도로명 자료 | `public/roads.json` | 행정안전부 [도로명주소 한글](https://business.juso.go.kr/jst/jstAddressDownload)(2026년 11월 전체분)에서 도로 이름과 건물번호 구간만 뽑아 위의 동네 자료와 이은 표예요. [공공데이터포털](https://www.data.go.kr/data/15050417/fileData.do)에 이용허락범위 제한 없음으로 적혀 있어요. |

동네 자료는 공식 자료를 옮긴 것이라 틀린 곳이 있을 수 있어요. 내 동네의 선거구가 다르게 나오면 이슈로 알려 주세요.

npm으로 설치하는 다른 패키지의 라이선스는 각 패키지 안에 있어요.
