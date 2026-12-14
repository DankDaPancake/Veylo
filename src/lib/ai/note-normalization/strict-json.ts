/** Parse JSON while rejecting repeated object keys, including escaped equivalents. */
export function parseStrictJson(json: string): unknown {
  const result: unknown = JSON.parse(json);
  let i = 0;
  const whitespace = () => { while (/\s/u.test(json[i] ?? '') && i < json.length) i++; };
  const string = (): string => {
    const start = i++;
    while (i < json.length) {
      if (json[i] === '\\') { i += 2; continue; }
      if (json[i++] === '"') return JSON.parse(json.slice(start, i)) as string;
    }
    throw new SyntaxError('unterminated string');
  };
  const value = (): void => {
    whitespace();
    if (json[i] === '{') {
      i++; whitespace();
      const keys = new Set<string>();
      if (json[i] === '}') { i++; return; }
      for (;;) {
        whitespace(); const key = string();
        if (keys.has(key)) throw new SyntaxError('duplicate key');
        keys.add(key); whitespace(); i++; value(); whitespace();
        if (json[i++] === '}') return;
      }
    }
    if (json[i] === '[') {
      i++; whitespace();
      if (json[i] === ']') { i++; return; }
      for (;;) { value(); whitespace(); if (json[i++] === ']') return; }
    }
    if (json[i] === '"') { string(); return; }
    while (i < json.length && !/[\s,}\]]/u.test(json[i])) i++;
  };
  value();
  return result;
}
