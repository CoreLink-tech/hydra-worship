import type { ArrangementToken, Song, Slide } from './types.js';
export function parseLyrics(text: string): Song {
  const sections: Song['sections'] = [];
  let current: Song['sections'][number] | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/^\[([^\]]+)\]$/);
    if (match) {
      const [type, ...label] = match[1].split(/\s+/);
      current = {
        type: type.toLowerCase(),
        label: label.join(' ') || undefined,
        lines: [],
      };
      sections.push(current);
    } else {
      current ??= { type: 'verse', lines: [] };
      if (!sections.includes(current)) sections.push(current);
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
  arrangement?: ArrangementToken[],
  linesPerSlide = 3,
): Slide[] {
  const chorus = song.sections.find((section) => section.type === 'chorus');
  const defaultTokens: ArrangementToken[] = [];
  for (const section of song.sections) {
    defaultTokens.push({
      type: section.type,
      occurrence:
        song.sections
          .filter((item) => item.type === section.type)
          .indexOf(section) + 1,
    });
    if (section.type !== 'chorus' && chorus && section.type !== 'verse')
      defaultTokens.push({ type: 'chorus', occurrence: 1 });
    if (
      section.type === 'verse' &&
      chorus &&
      song.sections.indexOf(section) > 0
    )
      defaultTokens.push({ type: 'chorus', occurrence: 1 });
  }
  const tokens: ArrangementToken[] = arrangement ?? defaultTokens;
  const occurrences = new Map<string, number>();
  const out: Slide[] = [];
  for (const token of tokens) {
    const occurrence =
      token.occurrence ?? (occurrences.get(token.type) ?? 0) + 1;
    occurrences.set(
      token.type,
      Math.max(occurrences.get(token.type) ?? 0, occurrence),
    );
    const section = song.sections.filter((item) => item.type === token.type)[
      occurrence - 1
    ];
    if (!section) continue;
    for (let i = 0; i < section.lines.length; i += linesPerSlide)
      out.push({
        id: `song-${out.length}`,
        text: section.lines.slice(i, i + linesPerSlide).join('\n'),
        section: section.type,
        sectionLabel: section.label,
      });
  }
  return out;
}
