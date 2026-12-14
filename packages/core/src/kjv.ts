/**
 * Node-only loader for the build-time downloaded KJV catalog.
 * Browser entry must never import this module.
 */
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BibleCatalog } from './types.js';
import { importBibleJson } from './bible.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export type KjvBundle = BibleCatalog & {
  meta?: {
    id: string;
    name: string;
    license: string;
    source: string;
    sourceUrl: string;
    verseCount: number;
    bookCount: number;
  };
};

/**
 * Load the KJV catalog produced by `scripts/download-kjv.mjs`.
 * Looks in packages/core/data/kjv.json relative to the package, or the path
 * given by env HYDRA_KJV_PATH.
 */
export async function loadBundledKjv(
  explicitPath?: string,
): Promise<KjvBundle> {
  const path =
    explicitPath ||
    process.env.HYDRA_KJV_PATH ||
    join(__dirname, '..', 'data', 'kjv.json');
  const raw = JSON.parse(await readFile(path, 'utf8')) as {
    books: unknown;
    verses: unknown;
    meta?: KjvBundle['meta'];
  };
  const catalog = importBibleJson({ books: raw.books, verses: raw.verses });
  return { ...catalog, meta: raw.meta };
}
