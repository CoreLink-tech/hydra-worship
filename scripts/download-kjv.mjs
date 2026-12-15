#!/usr/bin/env node
/**
 * Download verified public-domain KJV (66 books, 31,102 verses) at build time.
 * Source: eBible.org eng-kjv2006 (Crosswire / eBible standardized 1769 text).
 * Uses the VPL (verse-per-line) archive so LORD orthography is preserved.
 * Never commit the resulting data file; verify checksum before use.
 *
 * Usage: node scripts/download-kjv.mjs
 * Output: packages/core/data/kjv.json (gitignored)
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT_DIR = join(ROOT, 'packages', 'core', 'data');
const OUT_FILE = join(OUT_DIR, 'kjv.json');

const SOURCE_URL = 'https://ebible.org/Scriptures/eng-kjv2006_vpl.zip';
const SOURCE_LABEL =
  'eBible.org eng-kjv2006 VPL (Crosswire / eBible standardized 1769 KJV, protocanon only)';
// Pin after first verified download; override with KJV_SHA256 env for the zip or final json
const EXPECTED_JSON_SHA256 =
  process.env.KJV_SHA256 || "2ea889f7d63074d62ba4d0ef0b77266c2607d94c3430dd9b51e936a4a07dfb09";

const OSIS_TO_ID = {
  GEN: ['genesis', 'Genesis'],
  EXO: ['exodus', 'Exodus'],
  LEV: ['leviticus', 'Leviticus'],
  NUM: ['numbers', 'Numbers'],
  DEU: ['deuteronomy', 'Deuteronomy'],
  JOS: ['joshua', 'Joshua'],
  JDG: ['judges', 'Judges'],
  RUT: ['ruth', 'Ruth'],
  '1SA': ['1 samuel', '1 Samuel'],
  '2SA': ['2 samuel', '2 Samuel'],
  '1KI': ['1 kings', '1 Kings'],
  '2KI': ['2 kings', '2 Kings'],
  '1CH': ['1 chronicles', '1 Chronicles'],
  '2CH': ['2 chronicles', '2 Chronicles'],
  EZR: ['ezra', 'Ezra'],
  NEH: ['nehemiah', 'Nehemiah'],
  EST: ['esther', 'Esther'],
  JOB: ['job', 'Job'],
  PSA: ['psalms', 'Psalms'],
  PRO: ['proverbs', 'Proverbs'],
  ECC: ['ecclesiastes', 'Ecclesiastes'],
  SOL: ['song of solomon', 'Song of Solomon'],
  ISA: ['isaiah', 'Isaiah'],
  JER: ['jeremiah', 'Jeremiah'],
  LAM: ['lamentations', 'Lamentations'],
  EZE: ['ezekiel', 'Ezekiel'],
  DAN: ['daniel', 'Daniel'],
  HOS: ['hosea', 'Hosea'],
  JOE: ['joel', 'Joel'],
  AMO: ['amos', 'Amos'],
  OBA: ['obadiah', 'Obadiah'],
  JON: ['jonah', 'Jonah'],
  MIC: ['micah', 'Micah'],
  NAH: ['nahum', 'Nahum'],
  HAB: ['habakkuk', 'Habakkuk'],
  ZEP: ['zephaniah', 'Zephaniah'],
  HAG: ['haggai', 'Haggai'],
  ZEC: ['zechariah', 'Zechariah'],
  MAL: ['malachi', 'Malachi'],
  MAT: ['matthew', 'Matthew'],
  MAR: ['mark', 'Mark'],
  LUK: ['luke', 'Luke'],
  JOH: ['john', 'John'],
  ACT: ['acts', 'Acts'],
  ROM: ['romans', 'Romans'],
  '1CO': ['1 corinthians', '1 Corinthians'],
  '2CO': ['2 corinthians', '2 Corinthians'],
  GAL: ['galatians', 'Galatians'],
  EPH: ['ephesians', 'Ephesians'],
  PHI: ['philippians', 'Philippians'],
  COL: ['colossians', 'Colossians'],
  '1TH': ['1 thessalonians', '1 Thessalonians'],
  '2TH': ['2 thessalonians', '2 Thessalonians'],
  '1TI': ['1 timothy', '1 Timothy'],
  '2TI': ['2 timothy', '2 Timothy'],
  TIT: ['titus', 'Titus'],
  PHM: ['philemon', 'Philemon'],
  HEB: ['hebrews', 'Hebrews'],
  JAM: ['james', 'James'],
  '1PE': ['1 peter', '1 Peter'],
  '2PE': ['2 peter', '2 Peter'],
  '1JO': ['1 john', '1 John'],
  '2JO': ['2 john', '2 John'],
  '3JO': ['3 john', '3 John'],
  JUD: ['jude', 'Jude'],
  REV: ['revelation', 'Revelation'],
};

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(dest, buf);
}

function parseVpl(text) {
  const bookOrder = [];
  const bookMeta = new Map(); // id -> { name, chapters: Map<ch, maxVerse> }
  const verses = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    // GEN 1:1 text...
    const m = line.match(/^([A-Z0-9]+)\s+(\d+):(\d+)\s+(.*)$/);
    if (!m) continue;
    const [, code, chStr, vsStr, textBody] = m;
    const mapping = OSIS_TO_ID[code];
    if (!mapping) continue;
    const [id, name] = mapping;
    if (!bookMeta.has(id)) {
      bookMeta.set(id, { name, chapters: new Map() });
      bookOrder.push(id);
    }
    const chapter = Number(chStr);
    const verse = Number(vsStr);
    // Strip USFM-ish pilcrow and bracket markers used in VPL for italics
    let clean = textBody.replace(/^¶\s*/, '').replace(/\[|\]/g, '').trim();
    const meta = bookMeta.get(id);
    meta.chapters.set(
      chapter,
      Math.max(meta.chapters.get(chapter) ?? 0, verse),
    );
    verses.push({
      translationId: 'KJV',
      bookId: id,
      chapter,
      verse,
      text: clean,
    });
  }

  const books = bookOrder.map((id) => {
    const meta = bookMeta.get(id);
    const maxCh = Math.max(...meta.chapters.keys());
    const chapters = [];
    for (let c = 1; c <= maxCh; c++) chapters.push(meta.chapters.get(c) ?? 0);
    return { id, name: meta.name, aliases: [], chapters };
  });

  return { books, verses };
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const work = join(tmpdir(), `hydra-kjv-${process.pid}`);
  await mkdir(work, { recursive: true });
  const zipPath = join(work, 'eng-kjv2006_vpl.zip');

  console.log('Downloading', SOURCE_URL);
  await download(SOURCE_URL, zipPath);
  const zipBuf = await readFile(zipPath);
  console.log('ZIP SHA-256:', sha256(zipBuf));

  if (process.platform === 'win32') {
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${work.replace(/'/g, "''")}' -Force`,
      ],
      { stdio: 'inherit' },
    );
  } else {
    execFileSync('unzip', ['-qo', zipPath, '-d', work], { stdio: 'inherit' });
  }
  const vplPath = join(work, 'eng-kjv2006_vpl.txt');
  const vplText = await readFile(vplPath, 'utf8');
  const { books, verses } = parseVpl(vplText);

  if (books.length !== 66) {
    throw new Error(`Expected 66 books, got ${books.length}`);
  }
  if (verses.length !== 31102) {
    console.warn(`Warning: expected 31102 verses, got ${verses.length}`);
  }

  const sample = verses.find(
    (v) => v.bookId === 'genesis' && v.chapter === 2 && v.verse === 4,
  );
  if (!sample || !sample.text.includes('LORD')) {
    throw new Error(
      `Orthography check failed: Genesis 2:4 should contain LORD, got: ${sample?.text}`,
    );
  }

  // Hash only stable content (books + verses). meta.downloadedAt changes every run.
  const contentHash = sha256(
    Buffer.from(JSON.stringify({ books, verses }), 'utf8'),
  );
  console.log('Content SHA-256 (books+verses):', contentHash);
  if (EXPECTED_JSON_SHA256 && contentHash !== EXPECTED_JSON_SHA256) {
    throw new Error(
      `Checksum mismatch. Expected ${EXPECTED_JSON_SHA256}, got ${contentHash}`,
    );
  }

  const catalog = {
    meta: {
      id: 'kjv',
      name: 'King James Version',
      language: 'en',
      license:
        'Public domain (US; UK Crown rights may apply to commercial printing)',
      source: SOURCE_LABEL,
      sourceUrl: SOURCE_URL,
      verseCount: verses.length,
      bookCount: books.length,
      contentSha256: contentHash,
      downloadedAt: new Date().toISOString(),
    },
    books,
    verses,
  };

  const out = JSON.stringify(catalog);
  await writeFile(OUT_FILE, out, 'utf8');
  console.log(
    `Wrote ${OUT_FILE} (${books.length} books, ${verses.length} verses)`,
  );
  if (!EXPECTED_JSON_SHA256) {
    console.log('Pin with KJV_SHA256=' + contentHash);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
