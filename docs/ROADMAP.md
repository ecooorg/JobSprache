# Roadmap

Stage definitions and Owner decisions: `PLAN.md`. Verified project findings and technical backlog: `AUDIT_REPORT.md`. Legal, privacy, native-speaker and pilot-readiness items are owned by the Owner and are not engineering blockers.

| Stage | Status |
|---|---|
| 0 Order and automation | 0.7.6 deployed; 0.7.7 adds cancellation of timed-out requests and statistically correct latency medians. CI uses Node 24; 0.7.6 release gates passed. |
| 1 Diagnostics | Implemented: D1-backed global key rotation; per-key/model success/failure counts; median/p95 latency; first-browser-audio timing; daily monitor. 0.7.6 adds per-attempt model timing and outcomes. |
| 2 Language base | Built: 538 sourced records and 10 scenarios; data checks automated. Linguistic/native-speaker review is Owner-owned before external use. |
| 3 Voice selection | Technical benchmark harness and 20-phrase set prepared. Repeatable performance measurement is engineering work; reference recordings/listening and provider selection are Owner-owned. |
| 4 Voice dialogue | Turn-by-turn Gemini path deployed. Gemini Live proxy/client exists behind `STREAMING_VOICE_ENABLED=false`; deterministic protocol tests are engineering work. Real-key and physical-device acceptance are Owner-coordinated. |
| 5 Learning algorithms | Core implemented: FSRS, feedback, mistake repetition, learner-separated progress and next-scenario selection by term coverage. Proficiency-level adaptation is deferred pending a product definition, not a current technical blocker. |
| 6 Quality control | Implemented: 100-sentence live gate. Latest verified result on 0.7.6: 98% detection, 0% false alarms, 0% unanswered. Thresholds remain >=80% detection, <=5% false alarms, <=20% unanswered. |
| 7 Extension | PWA and desktop/mobile viewport tests implemented. Physical-device and pronunciation acceptance, legal/privacy readiness and pilot go/no-go are Owner-owned pre-use prerequisites. |

## Verified production snapshot — 0.7.6 (17 December 2026)

- Version 0.7.4 was the previous production baseline (source commit `e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa`, run `50127149938`).
- Version 0.7.5 was released from commit `cd1979a9e25e0bb26fb3eb38fbb3ad62d31ec9eb`; GitHub Actions run `50148545013` passed. Version 0.7.6 was deployed from commit `c7eed6036d6ceb0a2fbd63fa33aa1d7c914c5b2b`; run `50152816263` passed all four jobs, including deploy and smoke verification. Later operations/documentation-only pushes may advance runtime GIT_SHA without changing app version.
- Automated tests on 0.7.6: 71 unit tests and 27 Chromium E2E tests passed; Node 24 and dependency audit (0 vulnerabilities) verified.
- Live quality evaluation on 0.7.6: 98% seeded-error detection, 0% false alarms, 0% unanswered (100 reference sentences).
- Production smoke exercised numbered Gemini key slots (`GEMINI_API_KEY_1`…`_9`) successfully. The base `GEMINI_API_KEY` returned HTTP 429 for `gemini-3.5-flash-lite`; the global fallback remained available and six live turns succeeded.
- Six live turns passed on 0.7.6 (1,519, 1,050, 946, 1,726, 2,635 and 1,637 ms). Correct total-turn median: 1,578 ms; slowest 2,635 ms. The previous diagnostic printed the upper-middle sample (1,637 ms) instead of the statistical median; 0.7.7 fixes this. These measurements are total-turn round trips, not first-audio latency, and cannot be compared directly with the <1,000 ms first-audio target.
- Streaming voice remains disabled by default. D1 placement is WEUR, not Switzerland.

## Shared Gemini pool policy

All ten learner profiles and the Owner share every configured Gemini key. No slot is reserved or assigned to a learner. There are no per-learner API quotas, spending partitions or key-isolation rules, including for future paid keys. The same global pool and provider billing are shared. Learner progress and correction records remain separated by learner. Access codes derive from `APP_PASSPHRASE`, not a Gemini key.

Before external use, the Owner completes and signs off the legal/privacy, native-speaker, participant notice/consent, data-location, rights and pilot go/no-go items documented in `LEGAL_REVIEW_CHECKLIST.md`, `PILOT_PLAN.md` and `PRONUNCIATION_EVALUATION.md`. These items do not pause technical development.