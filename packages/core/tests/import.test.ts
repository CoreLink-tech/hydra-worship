import { describe, expect, it } from 'vitest';
import {
  importTranslationJson,
  importTranslationCsv,
} from '../src/import-translation.js';

describe('translation importer', () => {
  it('imports valid JSON and rejects kjv id', () => {
    const result = importTranslationJson({
      meta: {
        id: 'test',
        name: 'Test Version',
        language: 'en',
        license: 'Test licence',
        source: 'unit test',
      },
      books: [
        { id: 'john', name: 'John', aliases: ['Jn'], chapters: [1] },
      ],
      verses: [
        {
          translationId: 'test',
          bookId: 'john',
          chapter: 1,
          verse: 1,
          text: 'In the beginning',
        },
      ],
    });
    expect(result.catalog.verses).toHaveLength(1);
    expect(result.meta.id).toBe('test');

    expect(() =>
      importTranslationJson({
        meta: {
          id: 'kjv',
          name: 'KJV',
          license: 'pd',
          source: 'x',
        },
        books: [],
        verses: [],
      }),
    ).toThrow(/verified public-domain/);
  });

  it('imports CSV verses', () => {
    const csv = `translationId,bookId,chapter,verse,text
test,john,3,16,For God so loved the world`;
    const result = importTranslationCsv(csv, {
      id: 'test',
      name: 'Test',
      language: 'en',
      license: 'Test',
      source: 'unit',
    });
    expect(result.catalog.verses[0].text).toContain('loved');
  });
});
