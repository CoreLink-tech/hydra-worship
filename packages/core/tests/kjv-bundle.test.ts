import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseReference, searchVerses } from '../src/index.js';
import { importBibleJson } from '../src/bible.js';
import type { BibleCatalog } from '../src/types.js';

const dataPath = join(__dirname, '..', 'data', 'kjv.json');

describe('bundled KJV (when present)', () => {
  const available = existsSync(dataPath);
  it.skipIf(!available)('has 66 books and 31102 verses', () => {
    const raw = JSON.parse(readFileSync(dataPath, 'utf8'));
    expect(raw.books).toHaveLength(66);
    expect(raw.verses).toHaveLength(31102);
  });

  it.skipIf(!available)('parses John 3:16 and finds the text', () => {
    const raw = JSON.parse(readFileSync(dataPath, 'utf8'));
    const catalog = importBibleJson({
      books: raw.books,
      verses: raw.verses,
    }) as BibleCatalog;
    const result = parseReference('John 3:16', catalog);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const hits = searchVerses(catalog, 'only begotten', 'KJV');
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((v) => v.chapter === 3 && v.verse === 16)).toBe(true);
    }
  });
});
