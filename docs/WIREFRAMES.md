# Hydra.AI Worship — Phase 0 wireframes

These greyscale, static HTML wireframes target a 1920×1080 operator screen. They are original clean-room designs and contain no JavaScript framework or runtime integration. Controls are intentionally non-functional: each is annotated with purpose, shortcut, and expected error handling.

## Design language

- **Palette:** charcoal operator chrome (`#25282c`), white content surfaces, cool grey panel fills, dark borders and neutral warning states. No colour is used as the only signal.
- **Typography:** Arial/Helvetica system sans for dependable offline rendering; bold headings and compact metadata establish hierarchy.
- **Spacing:** 8 px base rhythm, 18 px panel padding, generous 16:9 preview areas.
- **Controls:** rectangular, high-contrast buttons with visible keyboard hints. Icons are represented by original text labels and simple geometric type badges in this phase.
- **Reliability language:** errors state what stayed safe, what failed, and the smallest next action. Preparation changes never silently alter the live output.

## Screens

1. [`01-operator-workspace.html`](wireframes/01-operator-workspace.html) — service order, slide grid, live output monitor, next-slide preview and library tabs.
2. [`02-scripture-search.html`](wireframes/02-scripture-search.html) — reference entry, translation selection, verse range and prepared slide preview.
3. [`03-song-editor.html`](wireframes/03-song-editor.html) — structured section markers, lyrics source and arrangement preview.
4. [`04-theme-editor.html`](wireframes/04-theme-editor.html) — text, background, safe-margin settings and preview.
5. [`05-display-settings.html`](wireframes/05-display-settings.html) — display detection, audience selection, resolution and test pattern.
6. [`06-settings.html`](wireframes/06-settings.html) — translation licence metadata, import, local data, backups and shortcuts.
7. [`07-empty-error-states.html`](wireframes/07-empty-error-states.html) — missing display, missing translation, recovery and missing media states.

## Live-operation shortcuts

| Action         | Shortcut    | Expected boundary behaviour                                                              |
| -------------- | ----------- | ---------------------------------------------------------------------------------------- |
| Next slide     | Right Arrow | At the final slide, retain the current slide and announce the boundary.                  |
| Previous slide | Left Arrow  | At the first slide, retain the current slide and announce the boundary.                  |
| Blank output   | B           | Hide audience content while retaining the prepared state.                                |
| Logo           | L           | Show the configured logo, or a neutral placeholder if none is configured.                |
| Clear output   | C           | Clear to black without changing the service order.                                       |
| Go live        | Space       | Send the prepared slide; if output is unavailable, preserve the existing audience slide. |
| Emergency stop | Esc         | Exit the active modal/action without changing live output.                               |

## Screen flow

```mermaid
flowchart LR
  A[Open service] --> B[Operator workspace]
  B --> C[Search scripture]
  B --> D[Edit song]
  B --> E[Edit slide theme]
  C --> F[Prepare item]
  D --> F
  E --> F
  F --> B
  B --> G{Operator confirms GO LIVE}
  G -->|Yes| H[Audience output]
  G -->|No| B
  B --> I[Display and settings]
  I --> B
```
