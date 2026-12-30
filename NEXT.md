# JobSprache — NEXT

Current state and work queue. Rules, Owner decisions and the document map are in [AGENTS.md](AGENTS.md); how the application works is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Update this file in the same commit as the work it describes. History is in Git commits and CI runs.

## Order of work (Owner, 2026-12-24)

1. Code and documentation until both are complete. A very high-quality mechanism comes first; whether single words are correct does not matter yet.
2. Testing on real devices, starting with the Owner's voice check on the tablet.
3. Native speaker and content work.
4. Pilot with learners, only when the Owner authorises it.

## Current state

- **Deployed:** 1.0.1 (see the latest CI run on `main`).
- **Addresses:** learners use https://jobsprache-mvp.ecooorg.workers.dev. The copy at https://ecooorg.github.io/JobSprache/ shares its web address with the Owner's other GitHub Pages sites, so it is not the address given to learners.
- **Data:** nightly database backup and log archive in the private `ecooorg/JobSprache-data`; D1 restore rehearsed 2026-12-24 (run `51646681674`).
- **Voice:** turn-by-turn Gemini. Streaming is disabled: no Live model is available on the project keys.
- **Not run:** real-device voice check, screen reader, load with real provider limits.

## Queue (code and documentation)

1. The Owner tests the interfaces A, B and C on the tablet and phone and chooses one. Then delete the others (`app/web/src/ui.ts`, `data-ui` in `styles.css`, the branches on `ui` in the screens) and the switch.
2. Measure reply latency in production, up to the first sound, and reduce it (target below).
3. Failure and data-integrity coverage wherever a defect is found; keep release checks reproducible.
4. Quality gate: add speech-recognition noise, safety language and regional variants without weakening thresholds.
5. Learner levels. Needs a product definition from the Owner first.
6. Reminders. Needs a product definition (channel and timing) from the Owner first.

## Built

| Stage | Built |
|---|---|
| Order and automation | CI gates, deployment with smoke check and rollback, nightly database backup with restore check, log archive, daily monitor |
| Diagnostics | Health check, event log, report page, global key rotation with cooldown, per-key and per-model timing |
| Language base | Sourced records, 40 Chur German lessons from the checked dictionary, 10 scenarios, dictionary search, native-speaker review page, automated data checks |
| Voice dialogue | Turn-by-turn Gemini, hands-free mode, repeat and slower playback, translation of replies; Gemini Live behind a disabled flag |
| Learning | Feedback with a second examiner, FSRS cards, progress, repetition of own mistakes, next-scenario choice |
| Quality control | Live gate on 100 reference sentences; ten-learner test against a fake Gemini; automatic WCAG and size checks |
| Interface | React web app with three interfaces on trial, guided next step, lessons in short parts, learner passwords, Owner view of progress, offline shell |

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

- The 217 dialect words of 0.8.1 were checked against the written Chur sources: 111 confirmed, 106 removed (`dictionary/word-check.md` in `ecooorg/JobSprache-data`, old data in its `archive/app-dialect-0.8.1/`). The 40 lessons use only words and phrases from the sources; a native speaker has not checked them. `lessons/review.html` there is the page for that.
- The English meanings (`lexicon/glosses-en.json` and the lesson tables in the data repository) are machine-written. For 466 lesson words the German equivalent and for 109 the base form are ours (marked in `lessons/lessons.md`).
- Few lesson words are technical: the Chur sources have hardly any (lessons 9 to 11).

## Known risks

- All learners share the provider quotas; real limits under ten learners are not measured.
- Books, sources and word lists were removed from the files of this repository on 2026-12-30, but its Git history still holds them. A cleaned history is ready to be written; the ruleset on `main` forbids the force-push until the Owner switches it off for that one push.
- The two closed pull requests (1 and 2) are read-only and keep showing old files even then, until GitHub Support removes them or the repository is made private (Owner).
- The app shows textbook phrases to signed-in learners; the Owner checks that this use is allowed.
- "Delete my learning data" empties the database, but earlier backups in the private repository keep the data (Core C2).
- The D1 primary is WEUR, not Switzerland. No Swiss-hosting claim is permitted.
- The provider check after deployment only warns; it does not roll back.
- `main` is not branch-protected on the current GitHub plan.

## Before other people use the app (Owner-owned, not engineering blockers)

Native-speaker review and reference recordings; legal and privacy review and processor contracts; data-location and retention decisions; learner notice and consent; licensing and rights; real-device acceptance; the paid Gemini tier; pilot go/no-go.
