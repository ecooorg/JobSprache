# Execution state

- **Status:** `IN_PROGRESS` — 0.7.4 remains the deployed production baseline; 0.7.5 technical validation and deployment are in progress. The Owner controls the later learner pilot.
- **Application version:** `0.7.5` (technical changes committed; latest CI run `50148369931` queued at checkpoint)
- **Latest technical HEAD:** `fdd22d42ad77ed634b2095e208ba5fd8fdcd0263`
- **0.7.4 production baseline commit:** `e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa`
- **Production Worker:** `jobsprache-mvp` at https://jobsprache-mvp.ecooorg.workers.dev
- **Verified 0.7.4 release deployment:** GitHub Actions run `50127149938`, 2026-12-17. Smoke check passed; deployment completed; rollback step was skipped. Later documentation-only pushes trigger the same deploy workflow and may advance the runtime GIT_SHA without changing application version 0.7.4; query `/api/health` for the current SHA.
- **Quality evaluation:** 100% seeded-error detection, 0% false alarms, 0% unanswered on 100 reference sentences (50 seeded errors, 50 clean).
- **Automated checks:** structure/privacy/secret gates passed; lint, TypeScript, data check, 62 unit tests, dependency audit (0 vulnerabilities), 27 Chromium E2E tests and Wrangler dry-run passed.
- **Production integration check:** all nine numbered Gemini slots `GEMINI_API_KEY_1`…`GEMINI_API_KEY_9` were exercised successfully; six live turns (five typed, one spoken) passed. The base slot `GEMINI_API_KEY` was not listed in the check output, so do not assume all ten slots are configured. Median turn latency was 2,019 ms; target is <1,000 ms.
- **Current runtime configuration:** streaming voice remains disabled (`STREAMING_VOICE_ENABLED=false`); the turn-by-turn Gemini path is the learner-facing voice path. The D1 database is in Western Europe (WEUR), not Swiss-hosted.
- **CI runtime:** `.github/workflows/ci.yml` uses Node 24 because `ts-fsrs@6.0.1` declares Node >=24. The 0.7.5 workflow must confirm this runtime and all new migrations/tests.
- **Done:** stages 0, 1 and 6; core of stage 5 (FSRS repetition, learner-separated progress, Russian feedback and next-scenario selection by term coverage); 10 modules/scenarios; shared D1-backed Gemini key rotation; PWA/offline shell; diagnostics; feature-flagged streaming prototype. New 0.7.5 work adds D1 single-flight analysis claims, idempotent review mutation, UTF-8 request byte limits, compact dialogue output budget and first-browser-audio timing.
- **Owner-owned before external use:** native-speaker review and recordings; Swiss privacy/legal and processor-contract review; data-location/retention decisions; participant notice/consent and learner-age requirements; licensing/rights clearance; physical-device acceptance requiring Owner-held devices; explicit pilot approval. These do not block technical development.
- **Next technical priority:** complete 0.7.5 CI, then use `talk.first_audio`, `turn.model` and `talk.reply` timings to profile and reduce latency. Continue automated Live protocol, reliability, security and data-integrity work. Keep streaming disabled until Owner-coordinated real-provider/device acceptance. The Owner handles all non-technical pre-use requirements before other people use the app.

See `docs/AUDIT_REPORT.md` for the full audit and prioritised remaining work.