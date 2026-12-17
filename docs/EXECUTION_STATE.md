# Execution state

- **Status:** `IN_PROGRESS` — the current application is deployed and automated gates are green; the learner pilot is not authorised.
- **Application version:** `0.7.4`
- **0.7.4 application source commit:** `e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa`
- **Production Worker:** `jobsprache-mvp` at https://jobsprache-mvp.ecooorg.workers.dev
- **Verified 0.7.4 release deployment:** GitHub Actions run `50127149938`, 2026-12-17. Smoke check passed; deployment completed; rollback step was skipped. Later documentation-only pushes trigger the same deploy workflow and may advance the runtime GIT_SHA without changing application version 0.7.4; query `/api/health` for the current SHA.
- **Quality evaluation:** 100% seeded-error detection, 0% false alarms, 0% unanswered on 100 reference sentences (50 seeded errors, 50 clean).
- **Automated checks:** structure/privacy/secret gates passed; lint, TypeScript, data check, 62 unit tests, dependency audit (0 vulnerabilities), 27 Chromium E2E tests and Wrangler dry-run passed.
- **Production integration check:** all nine numbered Gemini slots `GEMINI_API_KEY_1`…`GEMINI_API_KEY_9` were exercised successfully; six live turns (five typed, one spoken) passed. The base slot `GEMINI_API_KEY` was not listed in the check output, so do not assume all ten slots are configured. Median turn latency was 2,019 ms; target is <1,000 ms.
- **Current runtime configuration:** streaming voice remains disabled (`STREAMING_VOICE_ENABLED=false`); the turn-by-turn Gemini path is the learner-facing voice path. The D1 database is in Western Europe (WEUR), not Swiss-hosted.
- **CI runtime maintenance:** `.github/workflows/ci.yml` was updated to Node 24 because `ts-fsrs@6.0.1` declares Node >=24. The CI run for that follow-up commit is in progress; the deployed 0.7.4 run above used Node 22 and emitted an EBADENGINE warning.
- **Done:** stages 0, 1 and 6; core of stage 5 (FSRS repetition, learner-separated progress, Russian feedback and next-scenario selection by term coverage); 10 modules/scenarios; shared D1-backed Gemini key rotation; PWA/offline shell; diagnostics; feature-flagged streaming prototype. Proficiency-level placement/adaptation is not implemented.
- **Open:** streaming real-key/reconnect acceptance; physical Android/iOS microphone and speaker testing; native Churerdeutsch recordings and speaker scoring; review of the 321 Standard German records with review status `none`; Swiss privacy/legal sign-off; pilot consent/notice; copyright-history cleanup before publication.
- **Next technical priority:** reduce measured turn latency below the 1,000 ms target, then complete the streaming and physical-device acceptance tests. Do not start the learner pilot until all legal, native-speaker, device and Owner sign-off gates are complete.

See `docs/AUDIT_REPORT.md` for the full audit and prioritised remaining work.