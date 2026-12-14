# Architecture

`packages/core` is a DOM-free, strict TypeScript domain library. It owns Bible references, spoken normalization, navigation, slide generation, songs, services, commands, and the SQLite schema helper. `apps/desktop` is a deliberately small React/Vite operator shell; Electron main/preload and output-window plumbing remain the next integration increment.

All operator intent crosses one typed `CommandController`. Automated sources must emit `Suggestion` values (`type`, optional `reference`, `confidence`, `source`) and never dispatch directly. The operator confirms a suggestion through `confirm`, unless a future explicit auto-show preference is enabled. This keeps voice/AI out of the trusted live-output path.

Service saves use a sibling temporary file followed by rename and preserve the prior file as `.bak`. The loader falls back to the backup when the primary JSON is corrupt or incomplete.
