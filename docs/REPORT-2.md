# Phase 2 progress report (in progress)

## Done

- Core Milestone 1 fixes: song section order, scripture footer, service model split.
- Full KJV (66 / 31,102) downloaded at build time from midvash/bible-data; SHA-256 pinned;
  gitignored data file; shipped as installer extraResource.
- Translation JSON/CSV importer (rejects id=kjv); docs/IMPORT.md.
- Electron main + preload: dual windows, display change handling, contextIsolation.
- Operator UI: reference preview, word search, GO LIVE / Blank / Logo / Clear,
  keyboard shortcuts (disabled while typing), service Save/Open with backup,
  song lyrics paste + slides, clickable service order, media import (copy into
  userData library).
- Speech worker process stub with auto-restart; Auto mode toggle (off at start);
  detection → go-to-reference command path; docs/SPEECH.md design.
- Theme model defaults applied to audience slide view.
- CI workflow: install, download KJV, lint, format, typecheck, unit tests, Windows
  package attempt.

## Not yet complete (honest)

- Local sandbox unit test run blocked by slow/incomplete npm + electron install;
  **rely on GitHub Actions** for green verification.
- Real ASR models not benchmarked; worker is a stub (test-wav path only).
- Nigerian accent accuracy unmeasured (no church recordings yet).
- Audience media playback (image/video) not wired.
- Theme editor UI not built (defaults only).
- Announcement / sermon slide editor minimal.
- Playwright Electron E2E and silent install/uninstall not automated yet.
- App is unsigned; SmartScreen warning expected on Windows.
- Physical projector / mixer / church audio untested.

## Next priorities

1. Green CI on Windows + Ubuntu (unit tests + installer artifact).
2. Speech model benchmark table in SPEECH.md; integrate chosen model.
3. Media show on audience; simple announcement slides.
4. Theme editor UI with live preview.
5. Playwright smoke + FINAL-REPORT + SATURDAY checklist.
