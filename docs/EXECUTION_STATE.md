# Execution state

- **Status:** `IN_PROGRESS` — version 0.7.5 is deployed and all release-blocking CI gates passed. The Owner controls the later learner pilot.
- **Deployed application version:** `0.7.5` (GitHub Actions run `50148545013` PASS)
- **Next candidate:** `0.7.6` (per-model attempt telemetry; CI verification pending)
- **Main code/operations checkpoint before this documentation-only refresh:** `3b9a8ed862ff8beb05c6ebf7b4f04e6165ac10bc`
- **0.7.5 production release commit:** `cd1979a9e25e0bb26fb3eb38fbb3ad62d31ec9eb`
- **0.7.4 baseline commit:** `e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa`
- **Production Worker:** `jobsprache-mvp` at https://jobsprache-mvp.ecooorg.workers.dev
- **Verified 0.7.5 release deployment:** GitHub Actions run `50148545013`, 2026-12-17. Migration, deploy and production smoke passed; rollback step was skipped. Later operations/documentation-only pushes may advance runtime GIT_SHA without changing application version 0.7.5; query `/api/health` for the current SHA.
- **Quality evaluation:** 100% seeded-error detection, 0% false alarms, 0% unanswered on 100 reference sentences (50 seeded errors, 50 clean).
- **Automated checks:** structure/privacy/secret gates passed; lint, TypeScript, data check, 70 unit tests, dependency audit (0 vulnerabilities), 27 Chromium E2E tests and Wrangler dry-run passed. Extended provider-specific secret scanning and monitor issue-handler tests passed in workflow `50150593781`.
- **Production integration check:** numbered Gemini slots `GEMINI_API_KEY_1`…`GEMINI_API_KEY_9` all passed. The base `GEMINI_API_KEY` returned HTTP 429 for `gemini-3.5-flash-lite`; fallback remained available and six live turns (five typed, one spoken) succeeded. Median total turn latency was 1,654 ms; slowest 6,544 ms; target is <1,000 ms. This is a six-turn sample and not first-audio latency. `talk.first_audio` now records browser speech-synthesis start separately.
- **Current runtime configuration:** streaming voice remains disabled (`STREAMING_VOICE_ENABLED=false`); the turn-by-turn Gemini path is the learner-facing voice path. The D1 database is in Western Europe (WEUR), not Swiss-hosted.
- **CI runtime:** Node 24 is confirmed in the passing 0.7.5 workflow; `ts-fsrs@6.0.1` declares Node >=24. 70 unit tests and 27 Chromium E2E tests passed; dependency audit found 0 vulnerabilities. The extended security workflow `50150593781` also passed.
- **Done:** stages 0, 1 and 6; core of stage 5 (FSRS repetition, learner-separated progress, Russian feedback and next-scenario selection by term coverage); 10 modules/scenarios; shared D1-backed Gemini key rotation; PWA/offline shell; diagnostics; feature-flagged streaming prototype. New 0.7.5 work adds D1 single-flight analysis claims, idempotent review mutation, UTF-8 request byte limits, compact dialogue output budget and first-browser-audio timing.
- **Owner-owned before external use:** native-speaker review and recordings; Swiss privacy/legal and processor-contract review; data-location/retention decisions; participant notice/consent and learner-age requirements; licensing/rights clearance; physical-device acceptance requiring Owner-held devices; explicit pilot approval. These do not block technical development.
- **Next technical priority:** complete 0.7.6 verification, then use talk.first_audio, talk.reply, turn.model and turn.attempt timings to reduce median total turn latency from 1,654 ms toward <1,000 ms. Continue automated Live protocol, reliability, security and monitoring work. Keep streaming disabled until Owner-coordinated real-provider/device acceptance. The Owner handles all non-technical pre-use requirements before other people use the app.

See `docs/AUDIT_REPORT.md` for the full audit and prioritised remaining work.