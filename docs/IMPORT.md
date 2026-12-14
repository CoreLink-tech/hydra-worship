# Importing licensed Bible translations

Hydra.AI Worship never downloads, scrapes, generates or bundles copyrighted
translations (NKJV, NIV, AMP, etc.). Only the public-domain KJV is obtained
automatically at build time (see THIRD_PARTY.md).

If your church holds a licence to use another translation, import it yourself.

## JSON format

```json
{
  "meta": {
    "id": "nkjv",
    "name": "New King James Version",
    "language": "en",
    "license": "Copyright © Thomas Nelson. Used by permission.",
    "source": "File supplied by operator under church licence"
  },
  "books": [
    {
      "id": "john",
      "name": "John",
      "aliases": ["Jn"],
      "chapters": [51, 25, 36]
    }
  ],
  "verses": [
    {
      "translationId": "nkjv",
      "bookId": "john",
      "chapter": 3,
      "verse": 16,
      "text": "For God so loved the world..."
    }
  ]
}
```

- `meta.id` must match every `verse.translationId`.
- `id` of `"kjv"` is rejected (use the verified bundle).
- All books and verses are schema-validated; incomplete graphs are rejected.

## CSV format

**verses.csv** (header required):

```
translationId,bookId,chapter,verse,text
nkjv,john,3,16,For God so loved the world...
```

Text must not contain unescaped commas in v1.

**books.csv** (optional):

```
id,name,aliases,chapters
john,John,Jn|Joh,51|25|36
```

Aliases are pipe-separated; chapter verse-counts are pipe-separated.

If `books.csv` is omitted, book records are inferred from the verse rows.

## API

```ts
import { importTranslationJson, importTranslationCsv } from '@hydra/core';

const { catalog, meta } = importTranslationJson(parsedJson);
// or
const { catalog, meta } = importTranslationCsv(verseCsvText, metaObject, booksCsvText?);
```
