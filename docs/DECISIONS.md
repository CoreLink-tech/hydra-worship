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
