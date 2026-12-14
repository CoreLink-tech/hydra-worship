# Hydra.AI Worship

Offline-first, clean-room worship presentation workspace. Phase 0 wireframes are in `docs/wireframes/`; Phase 1 core implementation is in `packages/core`, with a minimal React/Vite shell in `apps/desktop`.

## Commands

```bash
npm install
npm run lint
npm run format:check
npm run typecheck
npm run test:unit
npm run build
npm run dist
```

The core includes deterministic Bible references and spoken-form normalization, navigation, scripture/song slides, service persistence with backup recovery, SQLite schema creation, and a typed command boundary. The desktop shell is intentionally minimal. Electron main/preload multi-display behavior, Playwright Electron tests, installer smoke testing, and a verified bundled KJV dataset remain documented limitations in [`docs/REPORT-1.md`](docs/REPORT-1.md).
