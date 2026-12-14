import type { ArrangementToken, Song, Slide } from './types.js';
export function parseLyrics(text: string): Song {
  const sections: Song['sections'] = [];
  let current: { type: string; label?: string; lines: string[] } | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\[([^\]]+)\]$/);
    if (m) {
      const [type, ...rest] = m[1].split(/\s+/);
      current = {
        type: type.toLowerCase(),
        label: rest.join(' ') || undefined,
        lines: [],
      };
      sections.push(current);
    } else {
      if (!current) {
        current = { type: 'verse', lines: [] };
        sections.push(current);
      }
      current.lines.push(line);
    }
  }
  return { title: '', sections };
}
export function serializeLyrics(song: Song): string {
  return song.sections
    .map(
      (s) =>
        `[${s.type}${s.label ? ` ${s.label}` : ''}]\n${s.lines.join('\n')}`,
    )
    .join('\n\n');
}
export function songSlides(
  song: Song,
  arrangement: ArrangementToken[] = song.sections.map((s) => ({
    type: s.type,
  })),
  linesPerSlide = 3,
): Slide[] {
  const out: Slide[] = [];
  for (const token of arrangement) {
    const s = song.sections.filter((x) => x.type === token.type)[
      (token.occurrence ?? 1) - 1
    ];
    if (!s) continue;
    for (let i = 0; i < s.lines.length; i += linesPerSlide)
      out.push({
        id: `song-${out.length}`,
        text: s.lines.slice(i, i + linesPerSlide).join('\n'),
        section: s.type,
      });
  }
  return out;
}
