# Work plan

Approved by the Owner on 2026-12-17. Priorities: full functionality, reliable algorithms and code, quality of results, response speed, automatic diagnostics, automated development.

## Owner decisions

1. Technical dialect: technical terms in Swiss Standard German inside sentences with verified Churerdeutsch pronunciation and grammar.
2. Deployment through GitHub Actions, only after required checks pass.
3. English interface and English explanations; learning content in German and dialect; learners translate further with their browser (Owner decision 2026-12-24).
4. **Gemini credentials and quotas:** all learners and the Owner use the same global pool of every configured Gemini key. No learner owns a key or has an individual quota/budget. Fallback tries the remaining keys. The same policy applies to future paid keys; do not introduce per-learner isolation or spending caps without a new explicit Owner decision. Each learner signs in with an own password; progress is separated by learner and visible to the Owner (2026-12-24). **Models (2026-12-24):** these keys give access to `gemini-3.1-flash-lite` and `gemini-3.5-flash-lite` only; their limits are sufficient. No Live model is available on them, so streaming voice stays disabled. The paid tier is taken when the app starts working with learners.
5. Learners are adults aged 20 to 60 from several countries; a native speaker reviews the material later (Owner, 2026-12-24). Learners begin only after the product is complete and fully tested and the Owner authorises the pilot. The Owner is solely responsible for all legal, privacy, contractual, linguistic/native-speaker, participant notice/consent, data-residency acceptability, licensing/rights and pilot go/no-go matters. These are Owner-owned pre-use prerequisites, not engineering tasks or blockers to technical development.

## Stages

Current versions and measurements are in [EXECUTION_STATE](EXECUTION_STATE.md) and the Git history.

| # | Stage | Built | Open engineering work |
|---|---|---|---|
| 0 | Order and automation | CI gates, deployment with smoke check and rollback, nightly database backup with restore check, log archive, daily monitor. | Keep release checks reproducible. |
| 1 | Diagnostics | Health check, event log, report page, global key rotation with cooldown, per-key/model timing, first-audio timing. | Use production measurements to reduce latency. |
| 2 | Language base | 538 sourced records, 10 scenarios, dictionary search, native-speaker review page, automated data checks. | Data-integrity regression coverage (content work is deferred by the Owner until the mechanism is finished). |
| 3 | Voice selection | Benchmark harness and 20 fixed phrases. | Repeatable latency and availability measurements. |
| 4 | Voice dialogue | Turn-by-turn Gemini path, hands-free mode, repeat and slower playback, translation of replies. Gemini Live behind a disabled flag. | Reconnect, lost replies, interruption and key fallback are tested; enable streaming only after a test on the Owner's device. |
| 5 | Learning algorithms | Analysis with second examiner, FSRS, learner progress, mistake repetition, next-scenario selection. | Learner levels (needs a product definition); reminders. |
| 6 | Quality control | Live gate on 100 reference sentences (50 seeded errors, 50 clean). | Cover speech-recognition noise, safety language and regional variants without weakening thresholds. |
| 7 | Extension | New web interface, PWA/offline shell, desktop and mobile browser tests. | Screen reader and real-phone checks (automatic WCAG checks run in CI). Avatar, camera, pronunciation scoring and a separate voice server are not planned now. |

## Targets (not measurements)

| Metric | Target |
|---|---|
| Median time to first reply audio | < 1,000 ms, later < 550 ms |
| Successful connections | >= 99% |
| Forbidden dialect forms | 0 |
| Seeded errors detected | >= 80% |
| False corrections | <= 5% |
| Unanswered evaluation items | <= 20% |

## Known risks and constraints

- No technical Churerdeutsch words were found in primary sources; native-speaker review is required.
- Whisper transcripts are close to Standard German and are not a dialect corpus.
- Voice cost per minute depends strongly on session length. All learners share all provider keys and quotas.
- The importer source documents are kept in the private repository; generated files and the Git history of this repository still contain their content, so rights must be checked before wider publication.
- The D1 primary is WEUR, not Switzerland. No Swiss-hosting claim is permitted.
- The provider diagnostic after deployment only warns; it does not roll back the Worker.
- `main` is not branch-protected on the current GitHub plan.

## Owner-owned pre-use prerequisites — not engineering blockers

The Owner completes these before other people use the app: native-speaker review and reference recordings; legal/privacy review and processor contracts; data-location and retention decisions; notices and participant consent; learner-age requirements; licensing/rights clearance; real-device acceptance; provider selection and paid-service approvals; pilot go/no-go.
