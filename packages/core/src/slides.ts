import type { Slide, Verse } from './types.js';
export function scriptureSlides(
  verses: Verse[],
  maxChars = 180,
  maxLines = 4,
): Slide[] {
  const out: Slide[] = [];
  for (const verse of verses) {
    const words = verse.text.split(/\s+/).filter(Boolean);
    let lines: string[] = [];
    let chars = 0;
    const flush = () => {
      if (!lines.length) return;
      out.push({
        id: `${verse.bookId}-${verse.chapter}-${out.length}`,
        text: lines.join('\n'),
        footer: `${verse.bookId} ${verse.chapter}:${verse.verse} · ${verse.translationId}`,
      });
      lines = [];
      chars = 0;
    };
    for (const word of words) {
      let remaining = word;
      while (remaining.length > maxChars) {
        if (lines.length) flush();
        out.push({
          id: `${verse.bookId}-${verse.chapter}-${out.length}`,
          text: remaining.slice(0, maxChars),
          footer: `${verse.bookId} ${verse.chapter}:${verse.verse} · ${verse.translationId}`,
        });
        remaining = remaining.slice(maxChars);
      }
      if (!remaining) continue;
      const candidate = chars ? `${lines.join(' ')} ${remaining}` : remaining;
      if (lines.length >= maxLines || candidate.length > maxChars) flush();
      lines.push(remaining);
      chars = lines.join(' ').length;
    }
    flush();
  }
  return out;
}
