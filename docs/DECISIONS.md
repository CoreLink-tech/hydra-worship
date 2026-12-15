# Decisions

## D-0001 — Separate clean-room repository

Phase 0 and Phase 1 remain in `hydra-worship`, never the existing `Hydra.Ai-worship` checkout.

## D-0002 — Minimal vertical slice

The core contracts are implemented before broad UI. The shell is intentionally non-production and proves the renderer build path without pretending Electron plumbing is complete.

## D-0003 — Deterministic parser

Reference parsing is regex/table driven and rejects unknown books, chapters, ranges, and unavailable verses. Spoken normalization is separate and contains no AI/audio dependency.

## D-0004 — Safe local persistence

Service saves use temp-then-rename and a previous-version backup; loading tries the backup after a parse/read failure.

## D-0005 — Dependency and translation policy

Only permissive dependencies are selected. KJV is metadata-only until a verified data bundle is supplied; licensed translations are imported by the operator rather than bundled.

## D-0006 — Durable queued service saves

Service writes are serialized per destination path. Each write uses a UUID-named sibling temporary file, flushes file contents before rename, and only copies a valid existing primary to `.bak`. Loading validates both primary and backup schemas and reports when recovery uses the backup.

## D-0007 — Browser-safe core boundary

`@hydra/core` exports DOM- and Node-independent domain behavior. Filesystem service persistence and SQLite helpers are available only from the explicit Node entrypoint so browser bundlers cannot pull Node built-ins into the renderer.

## D-0008 — Bible and arrangement semantics

Bible navigation follows the catalog's declared book order and never crosses translation IDs. Imported books and verses are validated as a complete graph. Song arrangements address repeated section occurrences, while generated slides retain both section type and optional label.

## D-0009 — Default song arrangement is section order

When no explicit arrangement is supplied to `songSlides`, slides are generated from the song's sections in declaration order. Each section is selected by its type and 1-based occurrence among sections of the same type. This prevents Verse 2 being rendered as a repeat of Verse 1 and correctly supports authored sequences such as V1 C V2 C B C. Explicit arrangement tokens remain authoritative when provided.

## D-0010 — Scripture slide footer and limits

`scriptureSlides` accepts an options object for maxChars, maxLines and an optional bookNameById map. Footer is always of the form "BookName chapter:verse · TRANSLATION". Slides never exceed the configured character or line limits; long words are hard-split when necessary.

## D-0011 — Milestone order and installer from M2

Milestones are completed and tested sequentially. From Milestone 2 onward every commit that advances the milestone leaves a buildable Windows installer via electron-builder. KJV text is obtained only from a verified public-domain source (eBible.org) with recorded URL, licence and checksum; no other translation text is generated or scraped.

## D-0012 — KJV acquisition at build time

Full KJV (66 books, 31,102 verses, no Apocrypha) is downloaded by `scripts/download-kjv.mjs` from the midvash/bible-data public-domain dataset (1769 text lineage). The file is written to `packages/core/data/kjv.json`, which is gitignored. SHA-256 may be pinned via `KJV_SHA256`. Verse text is never authored or generated inside the repository. Provenance is recorded in THIRD_PARTY.md.

## D-0013 — Licensed translation importer only

NKJV, NIV, AMP and other copyrighted translations are never downloaded, scraped, bundled or generated. Operators supply JSON or CSV files they are licensed to use. The importer validates schema and records source/licence metadata on the translation record. KJV text must never be labelled as another translation.

## D-0014 — Operator vs audience windows

Operator window runs on the primary display and is the only place edits, search and preparation occur. Audience window prefers a non-primary display (projector), goes fullscreen when a second display exists, and receives only explicit live commands (show-slide, blank, logo, clear). Preparing or editing never mutates the audience output.

## D-0015 — Service file location

Operator services are stored under the Electron `userData` directory at
`services/current.json`, with durable temp-then-rename writes and `.bak`
recovery. Save and Open are explicit actions; the last service is restored
on startup when a valid file (or backup) exists.

## D-0016 — Speech worker isolation

Speech recognition runs in a separate OS process (Milestone 3). Crashes
restart the worker only; the operator and audience windows stay up. All
auto detections still flow through `CommandController` so manual and
automatic paths stay identical.

## D-0015 — Browser-safe service model

Pure service helpers (`createService`, `addItem`, `removeItem`, `reorderItems`,
`isServiceFile`) live in `service-model.ts` and are exported from the browser
entry. Filesystem save/load remain Node-only in `service.ts` so the renderer
never pulls `node:fs`.

## D-0016 — Speech worker process isolation

Speech capture and ASR run in a forked child process (`worker-stub.mjs`). If
the worker exits, main and audience windows keep running and the worker is
restarted after a short delay. Auto mode is opt-in and off at startup.

## D-0017 — KJV provenance is eBible eng-kjv2006

The bundled KJV is downloaded from eBible.org `eng-kjv2006_vpl.zip` (Crosswire /
eBible standardized 1769 text, protocanon only). This preserves traditional
`LORD` orthography for the divine name. midvash was dropped because it
normalized LORD→Lord. D-0011/D-0012 are superseded by this decision for the
concrete source URL and checksum recorded in THIRD_PARTY.md.
