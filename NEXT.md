# JobSprache — NEXT

Current state and work queue. Rules, Owner decisions and the document map are in [AGENTS.md](AGENTS.md); how the application works is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Update this file in the same commit as the work it describes. History is in Git commits and CI runs.

## Order of work (Owner, 2026-12-24)

1. Code and documentation until both are complete. A very high-quality mechanism comes first; whether single words are correct does not matter yet.
2. Testing on real devices, starting with the Owner's voice check on the tablet.
3. Native speaker and content work.
4. Pilot with learners, only when the Owner authorises it.

## Current state

- **Deployed:** 0.8.1 (CI run `51660055254`: all jobs PASS).
- **Addresses:** learners use https://jobsprache-mvp.ecooorg.workers.dev. The copy at https://ecooorg.github.io/JobSprache/ shares its web address with the Owner's other GitHub Pages sites, so it is not the address given to learners.
- **Data:** nightly database backup and log archive in the private `ecooorg/JobSprache-data`; D1 restore rehearsed 2026-12-24 (run `51646681674`).
- **Voice:** turn-by-turn Gemini. Streaming is disabled: no Live model is available on the project keys.
- **Not run:** real-device voice check, screen reader, load with real provider limits.

## Queue (code and documentation)

1. Measure reply latency in production, up to the first sound, and reduce it (target below).
2. Failure and data-integrity coverage wherever a defect is found; keep release checks reproducible.
3. Quality gate: add speech-recognition noise, safety language and regional variants without weakening thresholds.
4. Learner levels. Needs a product definition from the Owner first.
5. Reminders. Needs a product definition (channel and timing) from the Owner first.

## Built

| Stage | Built |
|---|---|
| Order and automation | CI gates, deployment with smoke check and rollback, nightly database backup with restore check, log archive, daily monitor |
| Diagnostics | Health check, event log, report page, global key rotation with cooldown, per-key and per-model timing |
| Language base | Sourced records, 10 scenarios, dictionary search, native-speaker review page, automated data checks |
| Voice dialogue | Turn-by-turn Gemini, hands-free mode, repeat and slower playback, translation of replies; Gemini Live behind a disabled flag |
| Learning | Feedback with a second examiner, FSRS cards, progress, repetition of own mistakes, next-scenario choice |
| Quality control | Live gate on 100 reference sentences; ten-learner test against a fake Gemini; automatic WCAG and size checks |
| Interface | React web app, learner passwords, Owner view of progress, offline shell |

Not planned now: avatar, camera, pronunciation scoring, a separate voice server.

## Targets (not measurements)

| Metric | Target |
|---|---|
| Median time to first reply audio | < 1,000 ms, later < 550 ms |
| Successful connections | >= 99% |
| Forbidden dialect forms | 0 |
| Seeded errors detected | >= 80% |
| False corrections | <= 5% |
| Unanswered evaluation items | <= 20% |

## For the native-speaker stage

- All 217 entries of `app/data/reviews.json` say "approved" by a native speaker (reported 2026-12-17), while the Owner said on 2026-12-24 that a native speaker will check the material later. Confirm which is true before relying on these approvals.
- The 217 dialect words were checked against the written Chur sources on 2026-12-24 (`dictionary/word-check.md` in `ecooorg/JobSprache-data`): 111 confirmed, 27 need another form, 9 another meaning, 29 are plausible, 41 have no source. The app data is unchanged.
- The 506 English meanings in `app/data/glosses-en.json` are machine-written.
- 8 German words appear in more than one record; 71 taught records have a dialect form and no German.
- No technical Churerdeutsch words were found in primary sources.

## Known risks

- All learners share the provider quotas; real limits under ten learners are not measured.
- Generated files and the Git history of this public repository contain content of the private source documents; rights must be checked before wider publication.
- "Delete my learning data" empties the database, but earlier backups in the private repository keep the data (Core C2).
- The D1 primary is WEUR, not Switzerland. No Swiss-hosting claim is permitted.
- The provider check after deployment only warns; it does not roll back.
- `main` is not branch-protected on the current GitHub plan.

## Before other people use the app (Owner-owned, not engineering blockers)

Native-speaker review and reference recordings; legal and privacy review and processor contracts; data-location and retention decisions; learner notice and consent; licensing and rights; real-device acceptance; the paid Gemini tier; pilot go/no-go.
