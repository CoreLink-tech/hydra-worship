#!/usr/bin/env node
/**
 * Download verified public-domain KJV (66 books, 31,102 verses) at build time.
 * Source: midvash/bible-data (derived from public-domain 1769 KJV / eBible lineage).
 * Never commit the resulting data file; verify checksum before use.
 *
 * Usage: node scripts/download-kjv.mjs
 * Output: packages/core/data/kjv.json (gitignored)
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT_DIR = join(ROOT, 'packages', 'core', 'data');
const OUT_FILE = join(OUT_DIR, 'kjv.json');

// midvash whole-Bible JSON (public domain)
const SOURCE_URL =
  'https://raw.githubusercontent.com/midvash/bible-data/main/versions/en/kjv/kjv.json';
// We compute checksum after download; record expected once known.
// First run will print the sha256 so it can be pinned.
const EXPECTED_SHA256 = process.env.KJV_SHA256 || "952c4b97e500261f183afa82d997909139797d6830fe464d1d7b45a7c130397d";

const BOOK_ID_MAP = {
  Genesis: 'genesis',
  Exodus: 'exodus',
  Leviticus: 'leviticus',
  Numbers: 'numbers',
  Deuteronomy: 'deuteronomy',
  Joshua: 'joshua',
  Judges: 'judges',
  Ruth: 'ruth',
  '1 Samuel': '1 samuel',
  '2 Samuel': '2 samuel',
  '1 Kings': '1 kings',
  '2 Kings': '2 kings',
  '1 Chronicles': '1 chronicles',
  '2 Chronicles': '2 chronicles',
  Ezra: 'ezra',
  Nehemiah: 'nehemiah',
  Esther: 'esther',
  Job: 'job',
  Psalms: 'psalms',
  Proverbs: 'proverbs',
  Ecclesiastes: 'ecclesiastes',
  'Song of Solomon': 'song of solomon',
  Isaiah: 'isaiah',
  Jeremiah: 'jeremiah',
  Lamentations: 'lamentations',
  Ezekiel: 'ezekiel',
  Daniel: 'daniel',
  Hosea: 'hosea',
  Joel: 'joel',
  Amos: 'amos',
  Obadiah: 'obadiah',
  Jonah: 'jonah',
  Micah: 'micah',
  Nahum: 'nahum',
  Habakkuk: 'habakkuk',
  Zephaniah: 'zephaniah',
  Haggai: 'haggai',
  Zechariah: 'zechariah',
  Malachi: 'malachi',
  Matthew: 'matthew',
  Mark: 'mark',
  Luke: 'luke',
  John: 'john',
  Acts: 'acts',
  Romans: 'romans',
  '1 Corinthians': '1 corinthians',
  '2 Corinthians': '2 corinthians',
  Galatians: 'galatians',
  Ephesians: 'ephesians',
  Philippians: 'philippians',
  Colossians: 'colossians',
  '1 Thessalonians': '1 thessalonians',
  '2 Thessalonians': '2 thessalonians',
  '1 Timothy': '1 timothy',
  '2 Timothy': '2 timothy',
  Titus: 'titus',
  Philemon: 'philemon',
  Hebrews: 'hebrews',
  James: 'james',
  '1 Peter': '1 peter',
  '2 Peter': '2 peter',
  '1 John': '1 john',
  '2 John': '2 john',
  '3 John': '3 john',
  Jude: 'jude',
  Revelation: 'revelation',
};

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function convert(raw) {
  // midvash format: { version, name, language, license, books: [{ book, bookId, englishName, chapters: [{ chapter, verses: [{ number, text }] }] }] }
  const books = [];
  const verses = [];
  let verseCount = 0;

  for (const b of raw.books || []) {
    const english = b.englishName || b.book;
    const id = BOOK_ID_MAP[english] || String(english).toLowerCase();
    const chapterLens = (b.chapters || []).map(
      (ch) => (ch.verses || []).length,
    );
    books.push({
      id,
      name: english,
      aliases: [],
      chapters: chapterLens,
    });
    for (const ch of b.chapters || []) {
      for (const v of ch.verses || []) {
        verses.push({
          translationId: 'KJV',
          bookId: id,
          chapter: ch.chapter,
          verse: v.number,
          text: String(v.text || '').trim(),
        });
        verseCount++;
      }
    }
  }

  if (books.length !== 66) {
    throw new Error(`Expected 66 books, got ${books.length}`);
  }
  if (verseCount !== 31102) {
    console.warn(`Warning: expected 31102 verses, got ${verseCount}`);
  }

  return {
    meta: {
      id: 'kjv',
      name: 'King James Version',
      language: 'en',
      license: 'Public domain (US; UK Crown rights may apply to printing)',
      source:
        'https://github.com/midvash/bible-data (versions/en/kjv) — public-domain 1769 KJV text',
      sourceUrl: SOURCE_URL,
      verseCount,
      bookCount: books.length,
      downloadedAt: new Date().toISOString(),
    },
    books,
    verses,
  };
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  let buf;
  try {
    await access(OUT_FILE);
    console.log('Existing', OUT_FILE, '— re-downloading to verify…');
  } catch {
    // none
  }

  console.log('Downloading', SOURCE_URL);
  buf = await download(SOURCE_URL);
  const hash = sha256(buf);
  console.log('SHA-256:', hash);

  if (EXPECTED_SHA256 && hash !== EXPECTED_SHA256) {
    throw new Error(
      `Checksum mismatch. Expected ${EXPECTED_SHA256}, got ${hash}`,
    );
  }

  const raw = JSON.parse(buf.toString('utf8'));
  const catalog = convert(raw);
  const out = JSON.stringify(catalog);
  await writeFile(OUT_FILE, out, 'utf8');
  console.log(
    `Wrote ${OUT_FILE} (${catalog.meta.bookCount} books, ${catalog.meta.verseCount} verses)`,
  );
  if (!EXPECTED_SHA256) {
    console.log(
      '\nPin this checksum by setting KJV_SHA256=' + hash + ' in CI/scripts.',
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
