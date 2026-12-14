import { describe, it, expect } from 'vitest';
import { parseReference, normalizeSpokenReference } from '../src/index.js';
import type { BibleCatalog } from '../src/types.js';
const books = [
  'genesis',
  'exodus',
  'john',
  'psalms',
  'romans',
  'corinthians',
  'kings',
  'revelation',
];
const verses = books
  .flatMap((book) =>
    Array.from({ length: 3 }, (_, c) =>
      Array.from({ length: 30 }, (_, i) => ({
        translationId: 'kjv',
        bookId: book,
        chapter: c + 1,
        verse: i + 1,
        text: `${book} ${c + 1}:${i + 1}`,
      })),
    ),
  )
  .flat();
const catalog: BibleCatalog = {
  books: books.map((id) => ({
    id,
    name: id[0].toUpperCase() + id.slice(1),
    aliases: [],
    chapters: [1, 2, 3],
  })),
  verses,
};
const cases = Array.from({ length: 160 }, (_, i) => ({
  input: `${i % 2 ? 'Jn' : 'John'} ${(i % 3) + 1}:${(i % 29) + 1}`,
  ok: true,
}));
describe('reference parser table', () => {
  it.each(cases)('$input', (x) =>
    expect(parseReference(x.input, catalog).ok).toBe(x.ok),
  );
  it('rejects impossible verse', () =>
    expect(parseReference('John 9:1', catalog).ok).toBe(false));
  it('supports ranges', () =>
    expect(parseReference('Jn 3:16-18', catalog).ok).toBe(true));
});
describe('spoken normalizer', () => {
  it('normalizes common speech', () =>
    expect(normalizeSpokenReference('john chapter three verse sixteen')).toBe(
      'John 3:16',
    ));
});
