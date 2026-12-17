# Roadmap

Stage definitions and Owner decisions: `PLAN.md`. Verified project findings and outstanding risks: `AUDIT_REPORT.md`.

| Stage | Status |
|---|---|
| 0 Order and automation | Implemented; 0.7.4 deployed. CI workflow updated to Node 24 to satisfy ts-fsrs; follow-up workflow validation is pending. |
| 1 Diagnostics | Implemented: D1-backed global key rotation; per-key/model success and failure counts; median/p95 latency; daily monitor. |
| 2 Language base | Built: 538 sourced records, 10 scenarios; 217 dialect records approved; 321 Standard German records still have review status `none`; 103 dialect-only records have no Standard German equivalent. Native-speaker review remains necessary. |
| 3 Voice selection | Benchmark and 20-phrase set prepared; no provider selected. Native-speaker recordings, listening scores and measured cost/latency comparison remain open. |
| 4 Voice dialogue | Turn-by-turn Gemini path deployed. Gemini Live WebSocket proxy/client exists behind `STREAMING_VOICE_ENABLED=false`; real-key session-resumption/reconnect and physical-device acceptance remain open. |
| 5 Learning algorithms | Core implemented: FSRS, feedback, mistake repetition, learner-separated progress and next-scenario selection by term coverage. Proficiency-level placement/adaptation remains unimplemented. |
| 6 Quality control | Implemented: 100-sentence live gate. Latest verified result: 100% detection, 0% false alarms, 0% unanswered. Thresholds remain >=80% detection, <=5% false alarms, <=20% unanswered. |
| 7 Extension | Partially implemented: desktop and Android/iPhone Chromium viewport tests. Physical-device acceptance, pronunciation validation, Swiss privacy/legal review and learner pilot remain gated. |

## Verified production snapshot (17 December 2026)

- Application version 0.7.4 was first released from source commit `e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa`; GitHub Actions run `50127149938` passed all jobs, including deploy and smoke verification. Later documentation-only deploys may advance the runtime SHA without changing the app version.
- Automated tests: 62 unit tests and 27 Chromium E2E tests passed; dependency audit reported 0 vulnerabilities.
- Live quality evaluation: 100% seeded-error detection, 0% false alarms, 0% unanswered.
- Production smoke exercised nine numbered Gemini key slots (`GEMINI_API_KEY_1`…`_9`); the base slot was not shown in the log. Do not infer that all ten slots are configured.
- Six live turns passed; median total turn time was 2,019 ms, above the <1,000 ms target.
- Streaming voice remains disabled by default. D1 placement is WEUR, not Switzerland.

## Shared Gemini pool policy

All ten learner profiles and the Owner share every configured Gemini key. No slot is reserved or assigned to a learner. There are no per-learner API quotas, spending partitions or key-isolation rules, including for future paid keys. The same global pool and provider billing are shared. Learner progress and correction records remain separated by learner. Access codes derive from `APP_PASSPHRASE`, not a Gemini key.

The pilot remains unauthorised until the legal, privacy, native-speaker, device and Owner approval gates in `LEGAL_REVIEW_CHECKLIST.md`, `PILOT_PLAN.md` and `PRONUNCIATION_EVALUATION.md` are complete.