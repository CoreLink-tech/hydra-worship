import { describe, expect, it } from 'vitest';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import {
  importBibleJson,
  normalizeSpokenReference,
  nextVerse,
  parseReference,
  previousVerse,
  scriptureSlides,
  searchVerses,
  songSlides,
} from '../src/index.js';
import { createService } from '../src/service.js';
import { loadService, saveService } from '../src/node.js';
import { CommandController } from '../src/commands.js';
import type { BibleCatalog } from '../src/types.js';

const book = (id: string, name = id) => ({
  id,
  name,
  aliases: [],
  chapters: [1, 2, 3],
});
const catalog: BibleCatalog = {
  books: [
    book('genesis', 'Genesis'),
    book('matthew', 'Matthew'),
    book('john', 'John'),
    book('1 john', '1 John'),
    book('2 john', '2 John'),
    book('3 john', '3 John'),
    book('romans', 'Romans'),
    book('1 corinthians', '1 Corinthians'),
    book('song of solomon', 'Song of Solomon'),
    book('psalms', 'Psalms'),
  ],
  verses: Array.from({ length: 30 }, (_, index) => ({
    translationId: 'KJV',
    bookId: 'john',
    chapter: 3,
    verse: index + 1,
    text: `John verse ${index + 1}`,
  })),
};

describe('Milestone 1 persistence', () => {
  it('queues concurrent saves, uses distinct temporary files, flushes, and recovers only validated backups', async () => {
    const dir = await mkdtemp(join('/tmp', 'hydra-core-'));
    const path = join(dir, 'nested', 'service.json');
    const first = createService('first');
    const second = createService('second');
    await expect(
      Promise.all([saveService(path, first), saveService(path, second)]),
    ).resolves.toBeDefined();
    await expect(loadService(path)).resolves.toMatchObject({ name: 'second' });
    await writeFile(path, '{corrupt');
    await expect(
      loadService(path, {
        onBackupUsed: (message) => expect(message).toContain('.bak'),
      }),
    ).resolves.toMatchObject({ name: 'first' });
    await writeFile(`${path}.bak`, '{also corrupt');
    await expect(loadService(path)).rejects.toThrow(/valid service/i);
    await rm(dir, { recursive: true, force: true });
  });
});

describe('Milestone 1 references and navigation', () => {
  it('accepts common abbreviations and all numbered John forms while rejecting unnumbered Corinthians', () => {
    expect(parseReference('Gen 1:1', catalog).ok).toBe(true);
    expect(parseReference('Mt 1:1', catalog).ok).toBe(true);
    expect(parseReference('Rom 1:1', catalog).ok).toBe(true);
    expect(parseReference('1Jn 1:1', catalog).ok).toBe(true);
    expect(parseReference('Song of Solomon 1:1', catalog).ok).toBe(true);
    expect(parseReference('Corinthians 1:1', catalog).ok).toBe(false);
  });

  it('normalizes spoken ranges and ordinal book names', () => {
    expect(normalizeSpokenReference('psalm one hundred and nineteen')).toBe(
      'Psalms 119',
    );
    expect(normalizeSpokenReference('psalm twenty three')).toBe('Psalms 23');
    expect(
      normalizeSpokenReference(
        'first john chapter one verses sixteen to eighteen',
      ),
    ).toBe('1 John 1:16-18');
  });

  it('navigates in Bible order and keeps translation isolation', () => {
    const c: BibleCatalog = {
      books: [book('genesis'), book('john')],
      verses: [
        {
          translationId: 'KJV',
          bookId: 'john',
          chapter: 1,
          verse: 1,
          text: 'j',
        },
        {
          translationId: 'KJV',
          bookId: 'genesis',
          chapter: 1,
          verse: 1,
          text: 'g',
        },
        {
          translationId: 'NIV',
          bookId: 'genesis',
          chapter: 1,
          verse: 2,
          text: 'other',
        },
        {
          translationId: 'KJV',
          bookId: 'john',
          chapter: 1,
          verse: 2,
          text: 'j2',
        },
      ],
    };
    expect(nextVerse(c, c.verses[1])?.bookId).toBe('john');
    expect(previousVerse(c, c.verses[0])?.bookId).toBe('genesis');
  });
});

describe('Milestone 1 content boundaries', () => {
  it('keeps repeated song sections in arrangement order with labels', () => {
    const song = {
      title: 'Test',
      sections: [
        { type: 'verse', label: '1', lines: ['V1'] },
        { type: 'chorus', lines: ['C'] },
        { type: 'verse', label: '2', lines: ['V2'] },
        { type: 'bridge', lines: ['B'] },
      ],
    };
    expect(
      songSlides(song, undefined, 3).map(
        (slide) => `${slide.section}:${slide.text}`,
      ),
    ).toEqual([
      'verse:V1',
      'chorus:C',
      'verse:V2',
      'bridge:B',
    ]);
  });

  it('never exceeds character or displayed-line limits and uses the required footer', () => {
    const slides = scriptureSlides(
      [
        {
          translationId: 'KJV',
          bookId: 'john',
          chapter: 3,
          verse: 16,
          text: 'One two three four five six seven eight nine ten.',
        },
      ],
      { maxChars: 20, maxLines: 2, bookNameById: { john: 'John' } },
    );
    expect(slides.length).toBeGreaterThan(1);
    for (const slide of slides) {
      for (const line of slide.text.split('\n')) {
        expect(line.length).toBeLessThanOrEqual(20);
      }
      expect(slide.text.split('\n').length).toBeLessThanOrEqual(2);
      expect(slide.footer).toBe('John 3:16 · KJV');
    }
    // Words wrap into lines — not one word per line / per slide
    expect(slides[0].text.split(/\s+/).length).toBeGreaterThan(1);
  });

  it('packs a long verse into few slides rather than one word each', () => {
    const text =
      'Then the king Ahasuerus said unto Esther the queen and to Mordecai the Jew, Behold, I have given Esther the house of Haman, and him they have hanged upon the gallows, because he laid his hand upon the Jews.';
    const slides = scriptureSlides(
      [
        {
          translationId: 'KJV',
          bookId: 'esther',
          chapter: 8,
          verse: 9,
          text,
        },
      ],
      { maxChars: 80, maxLines: 4, bookNameById: { esther: 'Esther' } },
    );
    expect(slides.length).toBeLessThan(10);
    expect(slides.map((s) => s.text).join(' ')).toContain('Ahasuerus');
  });

  it('validates every imported record and makes empty searches return no results', () => {
    expect(() =>
      importBibleJson({
        books: [book('john')],
        verses: [
          {
            translationId: 'KJV',
            bookId: 'missing',
            chapter: 1,
            verse: 1,
            text: 'x',
          },
        ],
      }),
    ).toThrow(/book/i);
    expect(searchVerses(catalog, '   ')).toEqual([]);
  });

  it('uses typed go-live and clear commands', () => {
    const commands: unknown[] = [];
    const controller = new CommandController((command) =>
      commands.push(command),
    );
    controller.goLive({ slideId: 'x' });
    controller.clear({ reason: 'operator' });
    expect(commands).toEqual([
      { type: 'go-live', payload: { slideId: 'x' } },
      { type: 'clear', payload: { reason: 'operator' } },
    ]);
  });
});
