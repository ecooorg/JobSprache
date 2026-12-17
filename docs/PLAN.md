# Work plan

Approved by the Owner on 2026-12-17. Priorities: full functionality, reliable algorithms and code, quality of results, response speed, automatic diagnostics, automated development.

## Owner decisions

1. Technical dialect: technical terms in Swiss Standard German inside sentences with verified Churerdeutsch pronunciation and grammar.
2. Deployment through GitHub Actions, only after required checks pass.
3. English UI; learning content in German and dialect; explanations in Russian.
4. **Gemini credentials and quotas:** all learners and the Owner use the same global pool of every configured Gemini key. No learner owns a key or has an individual quota/budget. Fallback tries the remaining keys. The same policy applies to future paid keys; do not introduce per-learner isolation or spending caps without a new explicit Owner decision. Learning progress remains separated by learner.
5. Learners begin only after the product is complete and fully tested and the Owner authorises the pilot. The Owner is solely responsible for all legal, privacy, contractual, linguistic/native-speaker, participant notice/consent, data-residency acceptability, licensing/rights and pilot go/no-go matters. These are Owner-owned pre-use prerequisites, not engineering tasks or blockers to technical development.

## Stages and current status

| # | Stage | Current state | Remaining acceptance work |
|---|---|---|---|
| 0 | Order and automation | 0.7.4 deployed; 0.7.5 technical hardening is in progress. CI uses Node 24; 0.7.5 validation is pending. | Confirm 0.7.5 CI and deployment; strengthen automated release checks. |
| 1 | Diagnostics | Implemented: health/database checks, client error and latency log, report page, daily monitor, D1-backed global key rotation and per-key/model statistics. First browser speech-start timing is now instrumented. | Use production measurements to optimise first-audio and total-turn latency; add automated monitor/alert-path tests. |
| 2 | Language base | 538 sourced records, 10 scenarios, lessons and native-speaker review page. Data validation is automated. | Technical data-integrity and regression coverage are engineering work. Native-speaker approval of linguistic content is Owner-owned pre-use work. |
| 3 | Voice selection | Provider benchmark harness and 20 fixed phrases prepared. | Improve repeatable technical latency/availability measurements. Native-speaker recordings/listening and provider choice or paid-provider approval are Owner-owned. |
| 4 | Voice dialogue | Turn-by-turn Gemini path deployed; Gemini Live WebSocket proxy, one-time tickets and session-resumption code implemented behind a disabled flag. | Continue deterministic automated tests for reconnect, interruption, expiry, fallback and error handling. Real-key/paid-provider and physical-device acceptance are Owner-coordinated; keep the flag off. |
| 5 | Learning algorithms | Implemented: strict-schema analysis, second examiner, retry/fallback, D1-backed session claims, FSRS, learner progress, Russian feedback, mistake-driven repetition and next-scenario selection by prior term coverage. | Continue reliability, correctness and automated regression improvements. Proficiency-level adaptation requires a later product definition and is deferred, not an active engineering blocker. |
| 6 | Quality control | Implemented: 100 reference sentences (50 seeded errors, 50 clean), live Gemini gate. Latest verified result: 100% detection, 0% false alarms, 0% unanswered. | Expand evaluation for dialect variants, technical safety language and speech-recognition noise without weakening existing thresholds. |
| 7 | Extension | PWA/offline shell and desktop/mobile-viewport Chromium E2E projects implemented. | Improve browser automation and accessibility/reliability. Physical-device, pronunciation-validation and pilot acceptance are Owner-coordinated pre-use activities. Avatar remains last priority. |

## Targets (not measurements)

| Metric | Target |
|---|---|
| Median time to first reply audio | < 1,000 ms, later < 550 ms |
| Successful connections | >= 99% |
| Forbidden dialect forms | 0 |
| Seeded errors detected | >= 80% |
| False corrections | <= 5% |
| Unanswered evaluation items | <= 20% |

The 0.7.5 production smoke measured a 1,654 ms median total turn time over six turns (slowest 6,544 ms), about 18% below the previous 2,019 ms median but still above the <1,000 ms target. This is not a first-audio measurement; browser speech-synthesis start is separately instrumented as talk.first_audio. Browser speech-synthesis start is now measured separately as talk.first_audio; collect enough production samples before claiming an improvement.

## Known risks and constraints

- No technical Churerdeutsch words were found in primary sources; native-speaker review is required.
- Whisper transcripts are close to Standard German and are not a dialect corpus.
- Voice cost per minute depends strongly on session length. All learners intentionally share all provider keys and quotas; there are no per-learner limits or budget partitions. Provider billing and legal terms remain applicable.
- Unused original books and the transcription tool were moved to the `archive` branch. Two source files remain in `app/data/sources` as importer inputs; their licensing/redistribution rights and historical copies must be checked before any public release.
- The current D1 primary is WEUR, not Switzerland. No Swiss-hosting claim is permitted.
- The CI workflow uses Node 24 because `ts-fsrs@6.0.1` declares Node >=24; confirm the 0.7.5 run.
- The provider diagnostic step after deploy is marked `continue-on-error`; a provider smoke failure warns but does not itself roll back the Worker.
- `main` is not branch-protected on the current GitHub plan.

## Verified 0.7.4 release snapshot (17 December 2026)

GitHub Actions run `50148545013` deployed version 0.7.5 from commit `cd1979a9e25e0bb26fb3eb38fbb3ad62d31ec9eb`. All gates passed: 70 unit tests, 27 Chromium E2E tests, Node 24, dependency audit (0 vulnerabilities), Wrangler dry-run, D1 migration, deployment smoke and live quality (100% seeded-error detection, 0% false alarms, 0% unanswered on 100 sentences). Numbered Gemini slots 1–9 passed; base key received HTTP 429 on gemini-3.5-flash-lite, while fallback and six live turns succeeded. Median total turn time was 1,654 ms, slowest 6,544 ms.

The production feature flag remains `STREAMING_VOICE_ENABLED=false`. The D1 primary is WEUR. See `docs/EXECUTION_STATE.md` and `docs/AUDIT_REPORT.md` for the full operational snapshot and follow-up priorities.

## Technical backlog — execute without waiting on Owner-owned prerequisites

1. Keep the 0.7.5 production release green; current main has passed app tests and extended security checks.
2. Use the new talk.first_audio metric and existing model/turn timings to profile latency; optimise the request and speech-start path without weakening quality thresholds or silently increasing paid parallel calls.
3. Complete and extend tests for D1 atomic analysis claims, concurrent review deduplication and UTF-8 body limits.
4. Harden Gemini Live protocol handling with deterministic mocked tests for reconnect, interruption, ticket expiry, session resumption and fallback; keep production flag off until Owner-coordinated acceptance.
5. Improve quality-evaluation coverage for speech-recognition noise, technical safety language and valid regional variants without weakening thresholds.
6. Monitor the production alert path with a controlled failure/recovery event; keep migration/health checks and release gates reproducible.
7. Review and fix any additional issues exposed by CI, browser tests or production diagnostics.

## Owner-owned pre-use prerequisites — not engineering blockers

The Owner will complete these before other people use the app: native-speaker review and reference recordings; legal/privacy review and processor contracts; data-location and retention decisions; notices and participant consent; learner-age requirements; licensing/rights clearance; real-device acceptance requiring Owner-held devices or credentials; provider selection/paid-service approvals; and explicit pilot go/no-go. Technical work continues independently while these are pending.

Historical milestones 0.3.0–0.7.4 are recorded in CHANGELOG.md; current implementation and verification are tracked in docs/EXECUTION_STATE.md and docs/AUDIT_REPORT.md.
