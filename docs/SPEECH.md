# Offline speech-to-scripture (Milestone 3)

## Goals
- Capture mixer audio from a selectable input device.
- Live level meter, clipping warning, clear message if device disappears.
- Run recognition in a **separate process** so a crash never freezes the projector.
- Auto-restart the worker if it dies.
- Voice activity detection + local ASR (sherpa-onnx).
- Detect spoken Bible references in Nigerian English preaching style.
- Opt-in Auto mode (off at startup). 2-second confirm countdown (adjustable).
- Never auto-replace a live song/video/deck; only suggest.
- Local log only; no upload. Audio storage off by default.

## Model benchmark (required before shipping)

| Model | Licence (commercial OK?) | Ref accuracy | False triggers | End-of-speech → detect (ms) | Peak RAM | Notes |
| ----- | ------------------------ | ------------ | -------------- | --------------------------- | -------- | ----- |
| NVIDIA Parakeet TDT 0.6b int8 | *verify* | TBD | TBD | TBD | TBD | |
| Whisper small.en | MIT | TBD | TBD | TBD | TBD | |
| Streaming Zipformer English | *verify* | TBD | TBD | TBD | TBD | |

Pick by numbers. Ship only models whose licence allows commercial use. List each in THIRD_PARTY.md with URL and checksum. **Do not ship NCAIR1 / NigerianAccentedEnglish** (licence restricts use).

Models are downloaded at build time and verified; not committed to git. Large models may ship as a second file beside the installer.

## Nigerian accent
Real church recordings (when supplied by the operator) are the test set and stay out of the public repo. Until they arrive, state clearly that Nigerian-accent accuracy is **unmeasured**.

## Detection behaviour
- Phrases like “turn with me to the book of Romans chapter eight verse one”.
- Follow-ups: “verse two”, “next verse” using current chapter context.
- Constrain to real books/chapters/verses from the loaded catalog.
- Short pause so “John chapter three” + “verse sixteen” → one result.
- On detection: preview + visible countdown → GO LIVE (same typed command path).
- Esc or click cancels; newer detection replaces pending.
- One key undoes the last automatic change.
- Ignore repeat of the verse already showing.

## Test mode
Feed a WAV file in place of the microphone for CI / Playwright.

## Architecture sketch
```
[Operator UI] --IPC--> [Main] --spawn--> [Speech worker process]
                              <--results--
[Worker]: capture → VAD → ASR → reference parse → candidate
```

Worker is disposable; main and audience windows keep running if it exits.
