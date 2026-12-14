import Database from 'better-sqlite3';
export function openDatabase(file: string): Database.Database {
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.exec(
    `CREATE TABLE IF NOT EXISTS translations(id TEXT PRIMARY KEY,name TEXT NOT NULL,language TEXT NOT NULL,license TEXT NOT NULL,source TEXT NOT NULL,is_bundled INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,name TEXT NOT NULL,aliases TEXT NOT NULL);CREATE TABLE IF NOT EXISTS verses(translation_id TEXT NOT NULL,book_id TEXT NOT NULL,chapter INTEGER NOT NULL,verse INTEGER NOT NULL,text TEXT NOT NULL,PRIMARY KEY(translation_id,book_id,chapter,verse),FOREIGN KEY(translation_id) REFERENCES translations(id),FOREIGN KEY(book_id) REFERENCES books(id));CREATE INDEX IF NOT EXISTS verses_text_idx ON verses(text);`,
  );
  return db;
}
export function closeDatabase(db: Database.Database): void {
  db.close();
}
