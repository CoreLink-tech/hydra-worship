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
