import { describe, expect, it } from 'vitest';
import { normalizeSpokenReference, parseReference } from '../src/index.js';
import type { BibleCatalog } from '../src/types.js';

const catalog: BibleCatalog = {
  books: [
    { id: 'genesis', name: 'Genesis', aliases: ['Gen'], chapters: [1] },
    { id: 'matthew', name: 'Matthew', aliases: ['Mt'], chapters: [1] },
    { id: 'john', name: 'John', aliases: ['Jn'], chapters: [3] },
    { id: '1 john', name: '1 John', aliases: ['1Jn'], chapters: [1] },
    { id: 'romans', name: 'Romans', aliases: ['Rom'], chapters: [8] },
    { id: 'psalms', name: 'Psalms', aliases: ['Ps'], chapters: [23, 119] },
    {
      id: 'song of solomon',
      name: 'Song of Solomon',
      aliases: [],
      chapters: [1],
    },
  ],
  verses: [
    {
      translationId: 'KJV',
      bookId: 'genesis',
      chapter: 1,
      verse: 1,
      text: 'Beginning',
    },
    {
      translationId: 'KJV',
      bookId: 'john',
      chapter: 3,
      verse: 16,
      text: 'Love',
    },
    {
      translationId: 'KJV',
      bookId: 'john',
      chapter: 3,
      verse: 18,
      text: 'Believe',
    },
    {
      translationId: 'KJV',
      bookId: '1 john',
      chapter: 1,
      verse: 18,
      text: 'Witness',
    },
    {
      translationId: 'KJV',
      bookId: 'romans',
      chapter: 8,
      verse: 1,
      text: 'No condemnation',
    },
  ],
};

describe('reference parser', () => {
  it('resolves canonical names and common abbreviations', () => {
    for (const input of [
      'Genesis 1:1',
      'Gen 1:1',
      'Mt 1:1',
      'Rom 8:1',
      '1Jn 1:18',
      'Song of Solomon 1:1',
    ]) {
      expect(parseReference(input, catalog).ok, input).toBe(true);
    }
  });
  it('supports verse ranges and rejects malformed or unnumbered books', () => {
    expect(parseReference('Jn 3:16-18', catalog)).toMatchObject({
      ok: true,
      reference: { startVerse: 16, endVerse: 18 },
    });
    expect(parseReference('Corinthians 1:1', catalog).ok).toBe(false);
    expect(parseReference('John 3:99', catalog).ok).toBe(false);
    expect(parseReference('John', catalog).ok).toBe(false);
  });
});

describe('spoken references', () => {
  it('converts common Nigerian-English-friendly spoken forms', () => {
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
});
