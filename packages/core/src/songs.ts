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

/**
 * Build slides for a song.
 * - When arrangement is provided, tokens select by type + occurrence (1-based).
 * - When arrangement is omitted, slides follow the exact section order of the
 *   song, preserving labels. This supports patterns such as V1 C V2 C B C
 *   when the song was authored that way.
 */
export function songSlides(
  song: Song,
  arrangement?: ArrangementToken[],
  linesPerSlide = 3,
): Slide[] {
  let tokens: ArrangementToken[];
  if (arrangement && arrangement.length > 0) {
    tokens = arrangement;
  } else {
    // Default: sequential sections, each with its correct occurrence among
    // sections of the same type. This ensures Verse 2 is not played as Verse 1.
    const typeCounts = new Map<string, number>();
    tokens = song.sections.map((section) => {
      const count = (typeCounts.get(section.type) ?? 0) + 1;
      typeCounts.set(section.type, count);
      return { type: section.type, occurrence: count };
    });
  }

  const out: Slide[] = [];
  for (const token of tokens) {
    const occurrence = token.occurrence ?? 1;
    const matches = song.sections.filter((item) => item.type === token.type);
    const section = matches[occurrence - 1];
    if (!section) continue;
    for (let i = 0; i < section.lines.length; i += linesPerSlide) {
      out.push({
        id: `song-${out.length}`,
        text: section.lines.slice(i, i + linesPerSlide).join('\n'),
        section: section.type,
        sectionLabel: section.label,
      });
    }
  }
  return out;
}
