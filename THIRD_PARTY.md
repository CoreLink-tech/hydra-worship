# Third-party notices

All dependencies are selected from permissive licenses; no GPL/AGPL/LGPL/SSPL dependency is intentionally used. Transitive license review should be repeated by CI before release.

| Package                                             | Role                    | License          |
| --------------------------------------------------- | ----------------------- | ---------------- |
| TypeScript, Vitest, ESLint, Prettier                | build/test/tooling      | Apache-2.0 / MIT |
| React, React DOM, Vite, @vitejs/plugin-react        | renderer                | MIT              |
| Electron, electron-builder                          | desktop/runtime/package | MIT              |
| better-sqlite3                                      | SQLite binding          | MIT              |
| @types/_, @typescript-eslint/_, @vitest/coverage-v8 | types/tooling           | MIT              |

The bundled KJV metadata is marked public domain in the application, with provenance recorded as an operator-supplied public-domain dataset. No NIV, NKJV, AMP, or other licensed translation is bundled; imports must carry their own license/source metadata.
