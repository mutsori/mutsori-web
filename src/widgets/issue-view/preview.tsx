import styled, { css } from "styled-components";
import { subText } from "@/shared/ui";
import { twoColumns } from "./layout";

/**
 * 결과를 공개하기 전에 무엇이 나올지 알려 주는 빈 자리.
 * 그럴듯한 비율이나 색을 그리면 의견을 정하기 전에 다수를 짐작하게 되므로 값처럼 보이는 것은 그리지 않는다.
 */
const Tag = styled.span`
  flex:none; padding:3px 9px; border-radius:var(--radius-pill); background:var(--soft); color:var(--sub); font-size:var(--text-sm); font-weight:500; line-height:1.4;
`;
export const PreviewTag = () => <Tag data-nosnippet>미리보기</Tag>;

export const Title = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-2);
`;

const Opinion = styled.div`
  p { ${subText} }
  [data-bar] {
    height:22px; margin-top:var(--space-4); border:1px dashed var(--field); border-radius:5px;
    background:repeating-linear-gradient(135deg, var(--divider) 0 1px, transparent 1px 6px) var(--soft);
  }
  [data-names] { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:var(--space-1) 6px; margin-top:14px; color:var(--sub) }
  [data-names] span::before { content:""; display:inline-block; width:7px; height:7px; margin-right:6px; border-radius:50%; background:var(--field); vertical-align:.12em }
  @container (max-width:19rem) { [data-names] { display:flex; flex-wrap:wrap; column-gap:var(--space-4) } }
  @container (max-width:16rem) { [data-names] { flex-direction:column } }
`;
export const OpinionPreview = () => (
  <Opinion data-nosnippet>
    <p>첫 목소리가 들어오면 의견별 비율을 보여드려요.</p>
    <div aria-hidden="true"><div data-bar /><div data-names><span>찬성</span><span>반대</span><span>잘 모르겠음</span></div></div>
  </Opinion>
);

const Plot = styled.div`
  p { ${subText} }
  [data-plot] {
    display:grid; place-items:center; height:72px; margin-top:var(--space-4); color:var(--sub);
    border:solid var(--field); border-width:0 0 1px 1px;
    background:linear-gradient(var(--divider) 1px, transparent 1px) 0 0 / 100% 25%;
  }
  svg { fill:var(--surface) }
  ${twoColumns(css`[data-plot] { height:104px }`)}
`;
export const TrendPreview = () => (
  <Plot data-nosnippet>
    <p>100명이 참여하면 날마다 기록해요. 이틀치가 모이면 추이를 보여드려요.</p>
    <div data-plot aria-hidden="true">
      <svg focusable="false" width="36" height="36" viewBox="0 0 36 36" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="6" width="28" height="26" rx="5" /><path d="M4 14h28M11 3v7m14-7v7M10 20h4m2 0h4m2 0h4M10 25h4m2 0h4" /></svg>
    </div>
  </Plot>
);

const MapBlock = styled.section`
  container-type:inline-size;
  [data-paper] { display:flex; align-items:center; gap:var(--space-4); margin-top:10px; padding:var(--space-3) var(--space-4); background:var(--soft); border-radius:var(--radius-panel); color:var(--sub); text-wrap:balance }
  svg { flex:none; width:58px; height:96px }
  path { fill:var(--surface); stroke:var(--field); stroke-width:1.2; stroke-linejoin:round; vector-effect:non-scaling-stroke }
  > p { ${subText} margin-top:6px }
  @container (max-width:16rem) { svg { display:none } }
  ${twoColumns(css`
    ${Title} { min-height:var(--control) }
    [data-paper] { flex-direction:column; gap:var(--space-5); padding:var(--space-8) var(--space-4); text-align:center }
    svg { display:block; width:100%; height:320px }
  `)}
`;
/** public/map.json에서 바깥 윤곽만 남겨 줄인 모양. */
const OUTLINE = "M221,1437 194,1425 165,1429 152,1409 145,1366 135,1357 128,1360 120,1392 102,1408 70,1416 51,1397 97,1337 94,1304 114,1273 100,1249 101,1219 122,1192 118,1184 78,1196 67,1212 62,1185 46,1182 42,1173 53,1165 67,1174 107,1157 116,1162 123,1181 138,1178 107,1123 148,1041 177,1019 154,1008 152,992 180,965 185,941 204,926 197,914 167,895 172,883 201,870 188,842 163,821 163,758 147,687 137,676 128,681 139,728 127,737 113,723 98,655 90,646 72,644 61,615 84,576 103,571 115,585 126,581 130,572 119,546 155,526 199,541 228,541 196,482 171,468 177,453 207,443 188,423 181,390 141,406 126,395 134,379 174,365 176,354 132,346 85,283 94,275 115,282 138,271 176,286 194,283 206,230 242,208 287,141 325,113 358,103 426,108 492,101 560,114 618,81 634,61 641,22 654,16 666,29 727,169 834,315 862,377 913,455 935,522 938,584 952,633 938,668 943,711 927,773 938,839 933,860 945,869 971,851 979,864 947,989 944,1031 926,1054 916,1087 896,1107 883,1142 844,1179 817,1188 794,1181 777,1192 730,1162 717,1179 688,1177 687,1201 675,1222 681,1233 711,1227 734,1199 746,1205 752,1257 726,1296 711,1292 703,1265 666,1277 633,1233 620,1229 593,1237 572,1229 562,1209 546,1210 537,1219 541,1250 563,1234 575,1249 567,1296 522,1291 503,1262 491,1295 467,1297 458,1319 450,1321 439,1311 438,1272 427,1257 414,1258 401,1269 397,1292 426,1329 412,1352 428,1390 407,1368 378,1381 354,1370 346,1390 321,1388 329,1368 324,1348 355,1298 323,1310 297,1331 283,1376 261,1393 272,1407 270,1415 251,1429 232,1414 230,1430 221,1437ZM69,1302 47,1291 47,1268 27,1245 35,1232 47,1232 62,1250 72,1288 69,1302ZM20,1315 8,1311 -1,1290 13,1274 21,1278 26,1300 20,1315ZM496,1338 483,1326 495,1306 505,1323 496,1338ZM46,1352 32,1346 32,1329 51,1333 46,1352ZM226,1407 235,1387 231,1379 213,1396 226,1407ZM172,1489 164,1479 186,1462 197,1480 172,1489ZM143,1645 117,1630 108,1610 149,1560 266,1527 311,1549 311,1577 286,1612 224,1636 143,1645Z";
export const MapPreview = () => (
  <MapBlock aria-label="지도">
    <Title><h2>지도</h2><PreviewTag /></Title>
    <div data-paper data-nosnippet>
      <svg viewBox="-20 0 1020 1690" aria-hidden="true" focusable="false"><path d={OUTLINE} /></svg>
      <span>지역별 찬성 비율을 색으로 보여드려요.</span>
    </div>
    <p>첫 목소리가 들어오면 지도에 보여드려요.</p>
    <p>지도 출처 · 오마이뉴스</p>
  </MapBlock>
);
