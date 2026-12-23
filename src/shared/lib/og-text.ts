const WIDTH = 1072;
/** 한글은 1em, 나머지는 약 0.6em으로 잡은 어림값. */
const widthOf = (text: string) => [...text].reduce((w, c) => w + (/[\u1100-\uffff]/.test(c) ? 0.95 : c === " " ? 0.3 : 0.62), 0);

/** 낱말 중간에서 끊기지 않게 줄을 나누고, 세 줄에 들어가는 가장 큰 글자를 고른다. */
export function fitQuestion(question: string): { lines: string[]; size: number } {
  const words = question.trim().split(/\s+/);
  for (const size of [84, 76, 68, 60, 52]) {
    const wrap = (limit: number) => {
      const lines = [""];
      for (const word of words) {
        const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (lines.at(-1) && widthOf(joined) * size > limit) lines.push(word);
        else lines[lines.length - 1] = joined;
      }
      return lines;
    };
    const fits = (lines: string[]) => lines.every((l) => widthOf(l) * size <= WIDTH);
    const lines = wrap(WIDTH);
    if (lines.length > 3 || !fits(lines)) continue;
    // 줄 수는 그대로 두고 줄 길이를 고르게 맞춘다.
    let best = lines;
    for (let limit = WIDTH; limit > 200; limit -= 20) {
      const next = wrap(limit);
      if (next.length > lines.length) break;
      best = next;
    }
    return { lines: best, size };
  }
  // 띄어쓰기 없이 긴 글은 글자 수로 끊는다.
  const chars = [...question.trim()];
  const per = Math.floor(WIDTH / 52);
  return { lines: [0, 1, 2].map((k) => chars.slice(k * per, (k + 1) * per).join("")).filter(Boolean), size: 52 };
}
