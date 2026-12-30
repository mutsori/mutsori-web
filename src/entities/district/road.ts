/**
 * 고른 주소에서 국회의원 선거구를 찾는다. 주소는 카카오 우편번호 서비스가 돌려준 것이고,
 * 자료는 public/neighborhoods.json과 public/roads.json이다. 모든 계산은 브라우저 안에서 하고 우리 서버로 보내지 않는다.
 *
 * roads.json은 scripts/roads.py가 만든다. 한 줄은 [시·도, 시·군·구, {코드: "도로명|도로명"}, {도로명: [홀수 구간, 짝수 구간]}]이다.
 * 건물이 모두 한 선거구인 도로는 이름만 있고, 갈리는 도로는 건물번호 구간 [시작, 끝, 코드]가 있다.
 * 번호는 본번*10000+부번이다. 코드 ""는 정하지 못한 곳이다.
 */
import { simplify, squeeze, type Place } from "./neighborhood";

type Span = [from: number, to: number, code: string];
/** 선거구 코드 하나이거나, 본번이 홀수인 건물과 짝수인 건물의 구간이다. */
export type RoadTable = string | [odd: Span[], even: Span[]];
export type RoadRow = [region: string, city: string, single: Record<string, string>, split: Record<string, [Span[], Span[]]>];
/** 카카오가 돌려주는 값 가운데 쓰는 것. 없는 값은 빈 문자열이다. */
export type Address = {
  sido: string;
  sigungu: string;
  /** 법정동이나 법정리. 리이면 bname1에 읍·면이 있다. */
  bname: string;
  bname1: string;
  roadname: string;
  roadAddress: string;
  jibunAddress: string;
  buildingName: string;
};

const PLAIN = /[.·]|제(?=\d)/g;
/** 시·도는 자료처럼 줄이고, 세종은 시·군·구를 비운다. */
export function areaOf({ sido, sigungu }: Pick<Address, "sido" | "sigungu">) {
  const region = simplify(sido).trim();
  return { region, city: region === "세종" ? "" : sigungu.trim() };
}

/** 주소의 읍·면·동. 여러 선거구에 걸친 동네면 도로와 건물번호를 더 봐야 한다. */
export function placeOf(places: Place[], address: Address) {
  const { region, city } = areaOf(address);
  const name = squeeze(address.bname1 || address.bname);
  return name ? places.find(place => place.kind === "legal" && place.region === region && place.city === city && squeeze(place.name) === name) : undefined;
}

/**
 * 건물번호로 선거구를 찾는다. 번호가 있어야 하는데 없으면 undefined, 정하지 못하면 ""다.
 * 표에 없는 번호는 같은 코드의 건물 사이에 있을 때만 그 코드로 본다.
 */
export function roadDistrict(table: RoadTable, main?: number, sub = 0) {
  if (typeof table === "string") return table;
  if (!main) return undefined;
  const number = main * 10000 + sub;
  return table[1 - main % 2].find(([from, to]) => from <= number && number <= to)?.[2] ?? "";
}

/** "65", "65-1", "지하 65", "65번지"를 본번과 부번으로 읽는다. 뒤에 한글이 붙은 숫자는 건물번호가 아니다. */
export function buildingNumber(text: string) {
  const found = text.trim().match(/^(?:지하|공중)?\s*(\d{1,5})(?:\s*-\s*(\d{1,4}))?(?:번지)?(?![\d가-힣-])(?!\s*번?길)/);
  return found && Number(found[1]) ? { main: Number(found[1]), sub: Number(found[2] ?? 0) } : undefined;
}

/** 도로명과 건물번호로 선거구를 찾는다. 자료에 없거나 정하지 못하면 ""다. */
export function roadCode(rows: RoadRow[], address: Address) {
  const { region, city } = areaOf(address);
  const row = rows.find(row => row[0] === region && row[1] === city);
  const at = address.roadAddress.lastIndexOf(address.roadname);
  if (!row || !address.roadname || at < 0) return "";
  const plain = (name: string) => squeeze(name).replace(PLAIN, "");
  const name = plain(address.roadname);
  const [, , single, split] = row;
  const code = Object.keys(single).find(code => single[code].split("|").some(road => plain(road) === name));
  if (code !== undefined) return code;
  const table = Object.keys(split).find(road => plain(road) === name);
  const number = buildingNumber(address.roadAddress.slice(at + address.roadname.length));
  return (table && number && roadDistrict(split[table], number.main, number.sub)) || "";
}
