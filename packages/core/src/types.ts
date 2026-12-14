export type Book = {
  id: string;
  name: string;
  aliases: string[];
  chapters: number[];
};
export type Verse = {
  translationId: string;
  bookId: string;
  chapter: number;
  verse: number;
  text: string;
};
export type BibleCatalog = { books: Book[]; verses: Verse[] };
export type BibleReference = {
  bookId: string;
  bookName: string;
  chapter: number;
  startVerse?: number;
  endVerse?: number;
  normalized: string;
  confidence: number;
};
export type ParseResult =
  { ok: true; reference: BibleReference } | { ok: false; reason: string };
export type Slide = {
  id: string;
  text: string;
  footer?: string;
  section?: string;
  sectionLabel?: string;
};
export type SongSection = { type: string; label?: string; lines: string[] };
export type Song = { title: string; sections: SongSection[] };
export type ArrangementToken = { type: string; occurrence?: number };
export type ServiceItem = {
  id: string;
  type: 'scripture' | 'song' | 'slide-deck' | 'media' | 'announcement';
  title: string;
  payload: unknown;
};
export type ServiceFile = {
  schemaVersion: 1;
  updatedAt: string;
  name: string;
  items: ServiceItem[];
};
