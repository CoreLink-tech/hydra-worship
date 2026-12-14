import type { Slide, Verse } from './types.js';
export function scriptureSlides(
  verses: Verse[],
  maxChars = 180,
  maxLines = 4,
): Slide[] {
  const out: Slide[] = [];
  for (const v of verses) {
    const chunks = v.text.split(/(?<=[.!?;])\s+|(?<=,)\s+/);
    let lines: string[] = [];
    let len = 0;
    const flush = () => {
      if (lines.length)
        out.push({
          id: `${v.bookId}-${v.chapter}-${out.length}`,
          text: lines.join(' '),
          footer: `${v.bookId} ${v.chapter}:${v.verse} · ${v.translationId}`,
        });
      lines = [];
      len = 0;
    };
    for (const c of chunks) {
      if (
        lines.length >= maxLines ||
        len + c.length + (lines.length ? 1 : 0) > maxChars
      )
        flush();
      lines.push(c);
      len += c.length + 1;
    }
    flush();
  }
  return out;
}
