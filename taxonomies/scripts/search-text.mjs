export const fold = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’ʼ`]/g, "'").toLowerCase();

export function splitHighlight(text, query) {
  const words = [...new Set(fold(query).trim().split(/\s+/).filter((w) => w.length > 1))];
  const foldedWhole = fold(query).trim();
  if (foldedWhole.length > 1 && !words.includes(foldedWhole)) words.push(foldedWhole);
  if (!words.length) return [{ text, hit: false }];

  const folded = fold(text);
  if (folded.length !== text.length) return [{ text, hit: false }];

  const marks = new Array(text.length).fill(false);
  for (const w of words) {
    for (let i = folded.indexOf(w); i >= 0; i = folded.indexOf(w, i + 1)) {
      marks.fill(true, i, i + w.length);
    }
  }
  const parts = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || marks[i] !== marks[start]) {
      parts.push({ text: text.slice(start, i), hit: marks[start] });
      start = i;
    }
  }
  return parts;
}

export function snippetOf(def, query) {
  if (!def) return '';
  const fDef = fold(def);
  const terms = [fold(query).trim(), ...fold(query).trim().split(/\s+/)].filter((x) => x.length > 2);
  const hit = terms.find((w) => fDef.includes(w));
  if (!hit) return '';
  const idx = fDef.indexOf(hit);
  let from = Math.max(0, idx - 50);
  if (from) from = def.indexOf(' ', from) + 1 || from;
  return (from ? '…' : '') + def.slice(from, from + 130) + (from + 130 < def.length ? '…' : '');
}
