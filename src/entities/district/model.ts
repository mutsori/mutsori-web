import data from "./districts.json";

export type District = { code: string; name: string; sido: number; x: number; y: number };
export const SIDOS: string[] = data.sidos;
export const DISTRICTS: District[] = data.districts;

const byCode = new Map(DISTRICTS.map((d) => [d.code, d]));
export const findDistrict = (code: string) => byCode.get(code);
export const districtLabel = (d: District) => `${SIDOS[d.sido]} ${d.name}`;
