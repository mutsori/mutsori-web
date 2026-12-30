/**
 * 동네(읍·면·동)에서 국회의원 선거구를 찾는다. 자료는 public/neighborhoods.json이고
 * scripts/neighborhoods.py가 만든다. 모든 계산은 브라우저 안에서 하고 서버로 보내지 않는다.
 *
 * 한 줄은 [시·도, 시·군·구, 행정동, 선거구 코드, 법정동들]이다.
 * 법정동이 "이름=코드"이면 그 구역만 선거구가 다르고, "이름="이면 공식 자료로 정하지 못한 곳이다.
 * "다른 구/이름"은 그 구에 속한 법정동을 이 행정동이 함께 맡는다는 뜻이다.
 */
export type AreaRow = [region: string, city: string, town: string, code: string, legal: string[]];

/** 한 동네 안에서 선거구가 갈리는 조각. name은 한 번 더 물을 때 보여 주는 이름이고 code가 ""이면 정하지 못한 곳이다. */
export type Part = { name: string; code: string };
export type Place = {
  region: string;
  city: string;
  name: string;
  label: string;
  /** 법정동은 주소에 쓰는 동, 행정동은 주민센터가 맡는 동이다. */
  kind: "legal" | "administrative";
  parts: Part[];
  /** 검색에 쓰는 글자. 띄어쓰기와 가운뎃점을 빼고 옛 구 이름을 덧붙였다. */
  key: string;
};

// 2026년에 구가 바뀐 곳은 옛 이름으로도 찾는다. 인천 중구·동구·서구와 화성시.
const OLD_JUNG = /^(개항|도원|동인천|신포|신흥|연안|율목)동$/;
function formerCity(region: string, city: string, town: string) {
  if (region === "인천") {
    if (city === "검단구" || city === "서해구") return "서구";
    if (city === "영종구") return "중구";
    if (city === "제물포구") return OLD_JUNG.test(town) ? "중구" : "동구";
  }
  return "";
}

export const squeeze = (text: string) => text.replace(/[\s.·․,]/g, "");

export function buildPlaces(rows: AreaRow[]) {
  const legal = new Map<string, Place>();
  const administrative = new Map<string, Place>();
  function add(map: Map<string, Place>, kind: Place["kind"], region: string, city: string, name: string, part: Part, alias: string) {
    const label = [region, city, name].filter(Boolean).join(" ");
    let place = map.get(label);
    if (!place) map.set(label, place = { region, city, name, label, kind, parts: [], key: squeeze(label).replace(/제(?=\d)/g, "") });
    if (alias && !place.key.includes("|" + alias)) place.key += "|" + alias;
    if (!place.parts.some(p => p.name === part.name && p.code === part.code)) place.parts.push(part);
  }
  for (const [region, city, town, base, names] of rows) {
    const alias = formerCity(region, city, town);
    for (const raw of names) {
      const [path, override] = raw.split("=");
      const code = override ?? base;
      const [home, name] = path.includes("/") ? path.split("/") : [city, path];
      add(legal, "legal", region, home, name, { name: home === city ? town : city + " " + town, code }, alias);
      // 출장소는 이름으로 고르지 않는다. 맡은 법정동으로만 찾는다.
      if (!town.endsWith("출장소")) add(administrative, "administrative", region, city, town, { name, code }, alias);
    }
  }
  // 같은 이름이면 법정동을 쓴다. 행정동 하나의 선거구로 잘못 단정하지 않기 위해서다.
  const collator = new Intl.Collator("ko", { numeric: true });
  const byLabel = (a: Place, b: Place) => collator.compare(a.label, b.label);
  return [
    ...[...legal.values()].sort(byLabel),
    ...[...administrative.values()].filter(place => !legal.has(place.label)).sort(byLabel),
  ];
}

/** 동네 전체가 한 선거구면 그 코드를 준다. 갈리거나 정하지 못한 조각이 있으면 undefined다. */
export function singleDistrict(place: Place) {
  const code = place.parts[0].code;
  return code && place.parts.every(part => part.code === code) ? code : undefined;
}

/** 정하지 못한 동네에서 직접 고를 선거구 후보. 같은 시·군·구에 걸친 선거구다. */
export function districtsNear(places: Place[], place: Pick<Place, "region" | "city">) {
  const city = place.city.split(" ")[0];
  const codes = new Set<string>();
  for (const other of places) {
    if (other.region !== place.region || other.city.split(" ")[0] !== city) continue;
    for (const part of other.parts) if (part.code) codes.add(part.code);
  }
  return [...codes].sort();
}

export const simplify = (text: string) => text
  .replace(/(서울|부산|대구|인천|대전|울산|세종)시(?=\s|$)/g, "$1")
  .replace(/(강원|제주)도(?=\s|$)/g, "$1")
  .replace(/전남광주통합특별시/g, "전남광주")
  .replace(/충청북도/g, "충북").replace(/충청남도/g, "충남").replace(/경상북도/g, "경북")
  .replace(/경상남도/g, "경남").replace(/전라남도/g, "전남").replace(/전라북도/g, "전북").replace(/경기도/g, "경기")
  .replace(/특별자치[시도]|특별시|광역시|제(?=\d)|[.·․,]/g, "");

/** 띄어 쓴 낱말이 모두 들어 있는 동네와 점수. 이름이 꼭 맞으면 2점 이상이다. */
export function rankPlaces(places: Place[], query: string) {
  const words = simplify(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const needle = words.at(-1)!;
  function score(place: Place) {
    const name = place.name.replace(/제(?=\d)/g, "");
    if (name === needle) return 3;
    if (name.replace(/[동읍면가]$/, "") === needle) return 2;
    return Number(name.startsWith(needle));
  }
  return places
    .filter(place => words.every(word => place.key.includes(word)))
    .map(place => ({ place, score: score(place) }))
    .sort((a, b) => b.score - a.score);
}

/** 동네를 찾는다. 이름이 꼭 맞는 것, 이름으로 시작하는 것 순서다. */
export function searchPlaces(places: Place[], query: string, limit = 60) {
  return rankPlaces(places, query).slice(0, limit).map(found => found.place);
}
