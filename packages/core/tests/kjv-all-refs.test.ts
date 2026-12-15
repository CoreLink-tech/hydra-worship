import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseReference, normalizeSpokenReference } from '../src/index.js';
import { importBibleJson } from '../src/bible.js';
import type { BibleCatalog } from '../src/types.js';

const dataPath = join(__dirname, '..', 'data', 'kjv.json');
const available = existsSync(dataPath);

function loadCatalog(): BibleCatalog {
  const raw = JSON.parse(readFileSync(dataPath, 'utf8'));
  return importBibleJson({ books: raw.books, verses: raw.verses });
}

describe('every KJV verse is parseable by reference', () => {
  it.skipIf(!available)('parses all 31102 verse references', () => {
    const catalog = loadCatalog();
    expect(catalog.books).toHaveLength(66);
    expect(catalog.verses).toHaveLength(31102);
    let failed = 0;
    const samples: string[] = [];
    for (const v of catalog.verses) {
      const book = catalog.books.find((b) => b.id === v.bookId);
      const ref = `${book?.name ?? v.bookId} ${v.chapter}:${v.verse}`;
      const result = parseReference(ref, catalog);
      if (!result.ok) {
        failed++;
        if (samples.length < 10) samples.push(`${ref}: ${result.reason}`);
      }
    }
    expect(samples, `failures: ${samples.join('; ')}`).toEqual([]);
    expect(failed).toBe(0);
  });

  it.skipIf(!available)('accepts chapter-only references', () => {
    const catalog = loadCatalog();
    expect(parseReference('Psalm 23', catalog).ok).toBe(true);
    expect(parseReference('Psalms 23', catalog).ok).toBe(true);
    expect(parseReference('1 Cor 13', catalog).ok).toBe(true);
    expect(parseReference('John 3', catalog).ok).toBe(true);
  });

  it.skipIf(!available)('parses John 3:16 and spoken form', () => {
    const catalog = loadCatalog();
    const r = parseReference('John 3:16', catalog);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.reference.bookId).toBe('john');
      expect(r.reference.chapter).toBe(3);
      expect(r.reference.startVerse).toBe(16);
    }
    const spoken = normalizeSpokenReference(
      'turn with me to the book of Romans chapter eight verse one',
    );
    expect(spoken.toLowerCase()).toContain('romans');
    expect(spoken).toMatch(/8:1/);
    const parsed = parseReference(spoken, catalog);
    expect(parsed.ok).toBe(true);
  });

  it.skipIf(!available)('preserves LORD orthography', () => {
    const catalog = loadCatalog();
    const v = catalog.verses.find(
      (x) => x.bookId === 'genesis' && x.chapter === 2 && x.verse === 4,
    );
    expect(v?.text).toContain('LORD');
  });
});
