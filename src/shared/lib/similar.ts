/**
 * 두 글이 얼마나 비슷한지. 화면(그래프의 자리)과 서버(관리자에게 보여 줄 합치기 후보)가 함께 쓰는 순수 함수다.
 * 태그는 교집합을 합집합으로 나누고, 제목은 세 글자 조각이 겹치는 정도를 본다. 찬반, 성향, 글쓴이는 쓰지 않는다.
 * 조사나 띄어쓰기가 달라도 겹치게 글자와 숫자만 남겨 붙인 뒤 자른다. '증편'과 '더 자주'처럼 낱말이 다르면 놓친다.
 */
export type Alike = { title: string; tags: string[] };

/** 제목의 세 글자 조각. 글자와 숫자만 남기고 소문자와 NFC로 맞춘다. */
export function trigrams(title: string): Set<string> {
  const letters = [...title.normalize("NFC").toLowerCase()].filter((letter) => /[\p{L}\p{N}]/u.test(letter));
  const grams = new Set<string>();
  for (let i = 0; i + 3 <= letters.length; i++) grams.add(letters.slice(i, i + 3).join(""));
  return grams;
}
const shared = <T,>(a: Iterable<T>, b: Set<T>) => { let n = 0; for (const one of a) if (b.has(one)) n++; return n; };

/** 태그의 겹침. 교집합 ÷ 합집합. */
export function tagOverlap(a: string[], b: string[]) {
  const left = new Set(a), right = new Set(b);
  const both = shared(left, right);
  const all = left.size + right.size - both;
  return all ? both / all : 0;
}
/** 제목의 겹침. 겹친 조각 수를 짧은 쪽의 조각 수로 나눈다. 긴 제목이 짧은 제목을 품고 있으면 높다. */
export function titleOverlap(a: Set<string>, b: Set<string>) {
  const least = Math.min(a.size, b.size);
  return least ? shared(a, b) / least : 0;
}

export type Prepared = { tags: string[]; grams: Set<string> };
export const prepare = (post: Alike): Prepared => ({ tags: post.tags, grams: trigrams(post.title) });
/** 여러 글을 견줄 때는 조각을 한 번만 만들어 이 함수에 넘긴다. */
export const alike = (a: Prepared, b: Prepared) => (tagOverlap(a.tags, b.tags) + titleOverlap(a.grams, b.grams)) / 2;
/** 0(전혀 다름)에서 1(태그와 제목이 같음)까지. 순서를 바꿔도 값이 같다. */
export const similarity = (a: Alike, b: Alike) => alike(prepare(a), prepare(b));

/** 관리자에게 합치기 후보로 보여 줄 기준. 제목이 조금이라도 겹치고 전체 점수가 이만큼은 되어야 한다. */
export const CANDIDATE = { score: 0.3, title: 0.1 };

/**
 * 비슷한 글끼리 이어 무리를 만든다. 이어진 글은 한 무리가 되고, 점수는 무리 안에서 가장 높은 값이다.
 * 같은 자료면 순서까지 늘 같다. 점수가 높은 무리부터, 무리 안에서는 받은 순서대로다.
 */
export function clusters<T extends Alike & { id: string }>(posts: T[], limit = CANDIDATE): { score: number; posts: T[] }[] {
  const ready = posts.map(prepare);
  const root = posts.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  const best = new Map<number, number>();
  const pairs: [number, number, number][] = [];
  for (let i = 0; i < posts.length; i++)
    for (let j = i + 1; j < posts.length; j++) {
      if (titleOverlap(ready[i].grams, ready[j].grams) < limit.title) continue;
      const score = alike(ready[i], ready[j]);
      if (score >= limit.score) pairs.push([i, j, score]);
    }
  for (const [i, j] of pairs) root[find(j)] = find(i);
  for (const [i, , score] of pairs) best.set(find(i), Math.max(best.get(find(i)) ?? 0, score));
  return [...best].map(([head, score]) => ({ score, posts: posts.filter((_, i) => find(i) === head) }))
    .sort((a, b) => b.score - a.score || (a.posts[0].id < b.posts[0].id ? -1 : 1));
}
