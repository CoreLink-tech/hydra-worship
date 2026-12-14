# Decisions

## D-0001 — Separate clean-room repository

Phase 0 is implemented in `CoreLink-tech/hydra-worship`, a new repository, and not in the existing `CoreLink-tech/Hydra.Ai-worship` checkout. The existing repository is explicitly identified by the project prompt as a FreeShow-derived baseline and is left untouched.

## D-0002 — Static HTML only for Phase 0

Wireframes use plain HTML and CSS with no JavaScript framework. This keeps the checkpoint reviewable and avoids implying that any control is already functional.

## D-0003 — Greyscale reliability-first language

The wireframes use neutral greyscale contrast and text labels rather than decorative iconography. This supports projector-operator readability and avoids borrowing visual assets from other church software.
