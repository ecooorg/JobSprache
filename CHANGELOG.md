# Changelog

## [0.7.13] - 2026-12-24
### Change record
Workflow logs are now kept in the private data repository. The documentation is shorter: one document per topic, two outdated reports moved to the private archive, and an index in README.
### Technical record
`app/scripts/{log-archive,log-archive-lib}.mjs`, `logs` job in `data-backup.yml`, `app/test/{log-archive,docs}.test.ts`; `docs/AUDIT_REPORT.md` and `docs/ROADMAP.md` moved to `ecooorg/JobSprache-data` `archive/superseded-docs/`. 0.7.12 was deployed: run `51647083175` PASS. CI_PENDING.

## [0.7.12] - 2026-12-24
### Change record
The database is now copied every night into the private `ecooorg/JobSprache-data`, and each copy is checked by restoring it. The daily monitor reports a missing or old copy. The delete-data confirmation says that the Owner's backups keep earlier copies.
### Technical record
`.github/workflows/data-backup.yml`, `app/scripts/{data-backup,data-restore,backup-lib,cloudflare-d1}.mjs`, `app/test/backup.test.ts`, backup age check in `monitor.yml`. Needs `JOBSPRACHE_DATA_TOKEN` with Contents write. First production run and D1 rehearsal: PASS (run `51646681674`). The first CI run failed because the browser tests shared one diagnostic rate limit; tests not about the log now answer it locally (`app/e2e/quiet-test.ts`). CI_PENDING.

## [0.7.11] - 2026-12-24
### Change record
New interface from the Owner-approved mockups: Today, Practice, Lessons, Dictionary, Progress and Admin. New: dictionary search, hands-free mode, repeat and slower playback, translation of coach replies, and a choice of the language for translations and feedback (interface stays English; dictionary and lesson prompts stay Russian as in the source). Also published at https://ecooorg.github.io/JobSprache/ with the Worker as API.
### Technical record
React + Vite + TypeScript in `app/web/`, built to `app/dist/` (served by the Worker) and, with `PAGES_BASE` and `VITE_API_URL`, for GitHub Pages (new `pages` job after the verified deploy). Worker: `/api/translate`, `/api/dictionary`, `lang` on `/api/analyze`, `practised` in progress, CORS for `https://ecooorg.github.io` only, on app routes only. Old `talk`, `study` and home pages removed; diagnostics, access codes and streaming voice stay as Worker pages. Privacy gate now also scans `app/web`. Local lint, types, 90 unit tests, 39 browser tests: PASS. Real microphone and live provider on the Owner's device: NOT_RUN. CI_PENDING.

## [0.7.10] - 2026-12-24
### Change record
The two importer source documents are no longer in the public repository (Owner decision 2026-12-24). They are kept in the private `ecooorg/JobSprache-data` under `sources/`. Generated files (`lexicon.json`, `review.html`) and the Git history still contain their content.
### Technical record
`.github/workflows/ci.yml` fetches the sources with the read-only secret `JOBSPRACHE_DATA_TOKEN` before `data:check`; `app/data/sources/` removed and ignored; `AGENTS.md` updated. CI_PENDING.

## [Unreleased] - 2026-12-19
### Change record
AGENTS.md now starts with the rules shared by all ecooorg repositories (Shared Core v1: data in GitHub, Actions minutes, safety, honesty, working with the Owner, delivery), followed by the JobSprache project rules, which keep all previous content. The data-in-GitHub rule exposes two open items: no automatic D1 backup yet, and the `archive` branch is not yet copied to the private data repository.
Shared Core v2 (2026-12-19): precedence limit for security, private data repositories may hold any data in full, Releases are not main, no retention periods, one commit per logical change. JobSprache rules now follow Core C6 for language (documentation English; the German and Russian specifications are legacy source text, replacement is open work), tell the assistant to ask for write access instead of handing over files, and no longer forbid keeping transcripts in the private data repository.
The German and Russian long-term specifications are replaced by one English document, `docs/LONG_TERM_SPECIFICATION.md` (same content, translated; the old files are in the Git history). Learner-facing explanations may stay in the learner's language (Owner decision).
Shared Core v5 (2026-12-19): only Aether_Lab run data is bounded (100 MB); JobSprache keeps its data in full. Shared Core v4 (2026-12-19): rulesets protect only `main`; the `archive` branch was deleted after its verified copy. Shared Core v3 (2026-12-19): `main` is the only permanent branch; the former `archive` branch is kept in `ecooorg/JobSprache-data` under `archive/` (files plus Git bundle); workflow logs are kept compact; private data repositories run no checks.
### Technical record
Changed: `AGENTS.md`, `docs/PLAN.md`, `.github/scripts/agents-core-check.mjs` (new, hash check of the Core), `.github/workflows/ci.yml` (runs the check in the gates job). No app code or version change. CI_PENDING.

## [0.7.9] - 2026-12-18
### Change record
Audit fixes (external audit 2026-12-18): the public diagnostic log can no longer be flooded or made to read a large request, and anonymous events can no longer use up the budget of the app's own diagnostics. Also tooling: current Biome config, lint clean, GitHub Actions pinned to commits, state documents record that 0.7.8 is deployed.

### Technical record
- `app/src/http.ts` `readBody`: streams at most the limit and cancels the stream past it (no reliance on Content-Length); `readJson` uses it.
- `app/src/worker.ts` `postLog`: per-address `LOG_LIMIT` (60/min, `app/wrangler.toml`) before any body is read, then `readBody(4096)`; JS-01.
- `app/migrations/0009_event_source.sql` + `app/src/diag.ts`: `events.source`; public events have their own daily cap (`PUBLIC_DAILY_EVENT_CAP` = 1000), the Worker's own events keep 2000; JS-02. Tests in `app/test/worker.test.ts`.
- `.github/workflows/*.yml`: every action pinned to a full commit SHA with its tag in a comment; JS-03.
- `app/biome.json`: `biome migrate` (`rules.recommended` -> `rules.preset`); `app/public/stream.js` template literals; unused test parameter renamed in `app/test/live.test.ts`.
- `docs/EXECUTION_STATE.md`, `docs/AUDIT_REPORT.md`: 0.7.8 deployed and verified (run `50242847418`); daily monitor dispatched by the `ecooorg-scheduler` worker.

## [0.7.8] - 2026-12-18
### Change record
The shared Gemini pool now temporarily deprioritises credentials after provider rate-limit or authentication failures, reducing repeated calls to known-unavailable keys without assigning keys or quotas to individual learners. Cooling keys remain available as fallback if the rest of the global pool fails.

### Technical record
- Added additive D1 migration `0008_key_cooldowns.sql` for globally shared key-slot cooldown state.
- Prefer non-cooled slots in the existing atomic global rotation; retain cooled slots as fallback, ordered by earliest cooldown expiry.
- Apply a 60-second cooldown after HTTP 429 and a 15-minute cooldown after HTTP 401/403. Transient 5xx, network and timeout errors do not cool a key.
- Added deterministic tests for global ordering, fallback retention, expiry, authentication cooldown and transient-error handling.
- Verification: CI_PENDING. Candidate version 0.7.8; deployment and live provider timings not yet confirmed.

## [0.7.7] - 2026-12-17
### Change record
Timed-out or explicitly stopped dialogue requests are now cancelled at the fetch layer before reconnect/retry, avoiding unnecessary upstream work where the provider request is still in flight. Production latency reporting now calculates the statistical median correctly for even-sized samples.

### Technical record
- Added AbortController ownership to session connect/send operations; stop, timeout and session teardown abort the active request.
- Propagated AbortSignal through the turn-by-turn transport to fetch; a timed-out send is cancelled before one reconnect/retry is attempted.
- Added regression tests for timeout cancellation, stop cancellation, retry behavior and fetch signal propagation.
- Corrected post-deploy latency median calculation; added tests for odd/even/empty samples and input immutability.
- Verification: GitHub Actions run `50158588816` PASS for structure/privacy/secret gates, lint, typecheck, data validation, unit tests, Chromium E2E, dependency audit and Wrangler dry-run; extended security run `50158588789` PASS. Quality evaluation reused the prior passing cache for unchanged evaluation inputs. Production deployment and smoke PASS; provider diagnostic warned: 6-turn median 1,006.5 ms, slowest 5,203 ms, with base key/model HTTP 429. Version 0.7.7 is deployed.

## [0.7.6] - 2026-12-17
### Change record
Added per-model dialogue attempt telemetry so production latency and fallback behaviour can be diagnosed by key slot, model and outcome rather than only by final successful turn.

### Technical record
- Record per-model attempt duration and outcome (success, HTTP status, timeout, cancellation, rejected reply or error) as D1 diagnostic events; never log credentials or user text.
- Aggregate attempt counts, median and p95 by shared-pool key slot, model and outcome in the diagnostics report.
- Added regression tests for attempt callback outcomes and telemetry aggregation.
- Verification: GitHub Actions run `50152816263` PASS; deployed 0.7.6 from commit `c7eed6036d6ceb0a2fbd63fa33aa1d7c914c5b2b`. All four jobs passed: structure/privacy/secret gates, lint, typecheck, data validation, 71 unit tests, 27 Chromium E2E tests, dependency audit, Wrangler dry-run, live quality (98% detection / 0% false alarms / 0% unanswered on 100 sentences), migration, deploy and Worker smoke. Numbered Gemini slots 1–9 passed; base key/model returned HTTP 429 and was warned by the optional provider diagnostic. Six live turns succeeded; corrected median 1,578 ms, slowest 2,635 ms. Streaming remains disabled.

## [0.7.5] - 2026-12-17
### Change record
Technical reliability and latency work: concurrent analysis/review requests are idempotent, JSON limits are enforced in UTF-8 bytes, dialogue output is bounded more tightly, and first browser speech-start latency is measured separately.

### Technical record
- Added D1 migration `0007_analysis_claims.sql` and expiring single-flight claims so only one Worker request per learner/session calls Gemini; result, mistake and card persistence is guarded by the claim.
- Made FSRS card mutation conditional on the successful unique review insert; added concurrent analysis/review regression tests and transactional D1 test adapter.
- Reworked shared JSON parsing to count streamed UTF-8 bytes, cancel oversized requests and reject invalid UTF-8; added a multibyte boundary test.
- Reduced dialogue response budget from 1,024 to 384 output tokens (coach replies are constrained to at most three short sentences); added a request-budget test.
- Added `talk.turn.start` and `talk.first_audio` diagnostics to measure browser speech-synthesis start latency independently of full reply time.
- Included the analysis-claim table in the health schema check; aligned package-lock root version with app version.
- Strictly validate WebSocket subprotocols: reject duplicate/unknown tokens, malformed resume handles, empty/invalid key slots and expired one-time tickets; added deterministic parser and ticket-expiry tests.
- Updated Owner responsibility boundaries and technical backlog in AGENTS.md, PLAN.md, ROADMAP.md, EXECUTION_STATE.md, AUDIT_REPORT.md, LEGAL_REVIEW_CHECKLIST.md, PILOT_PLAN.md and SETUP_MVP.md.
- Verification: GitHub Actions run 50148545013 PASS and deployed 0.7.5 from commit cd1979a9e25e0bb26fb3eb38fbb3ad62d31ec9eb. Structure/privacy/secret gates, Node 24 lint/type/data checks, 70 unit tests, 27 Chromium E2E tests, Wrangler dry-run, 0 dependency vulnerabilities, live quality (100% detection / 0% false alarms / 0% unanswered on 100 sentences), D1 migration and production smoke check all passed. Post-deploy diagnostic exercised numbered key slots 1–9 successfully; the base GEMINI_API_KEY returned HTTP 429 for gemini-3.5-flash-lite, while fallback and six live turns succeeded. Median total turn time 1,654 ms; slowest 6,544 ms. The provider diagnostic step is warning-only/continue-on-error. Extended security workflow 50150593781 passed provider-secret scan and monitor issue-handler tests. Streaming remains disabled.

All notable changes to **KI-JobSprache GR** (`ecooorg/jobsprache`) are documented in this file.

## [0.7.4] - 2026-12-17
### Change record
Feedback analysis is stricter about distinguishing genuine German errors from stylistic preferences. Correct everyday phrases must remain unchanged, even when a more formal or idiomatic alternative exists.

### Technical record
- Tightened the primary analysis and second-examiner prompts with explicit examples from the live quality regression.
- Added a unit regression test that protects the no-style-rewrite rule.
- Preserved the live quality thresholds: at least 80% seeded-error detection, no more than 5% false alarms, and no more than 20% unanswered.
- Verification: GitHub Actions run 50127149938 PASS on application source commit e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa; live quality 100% detection / 0% false alarms / 0% unanswered, 62 unit tests and 27 Chromium E2E tests PASS, dependency audit 0 vulnerabilities, deployment smoke PASS. A subsequent CI maintenance change moved the workflow to Node 24 to satisfy ts-fsrs@6.0.1's declared engine; see docs/EXECUTION_STATE.md for the follow-up CI status.

## [0.7.3] - 2026-12-17
### Change record
Ten learner access codes are now supported in addition to the Owner. All ten learner profiles and the Owner share every configured Gemini key. No slot is privileged or assigned to a learner; any configured slot can activate live mode. Access codes derive from APP_PASSPHRASE, not from a provider key. There are no application-level per-learner API quotas or spending partitions, including for future paid keys. Learning data remains separated by learner.

### Technical record
- Added D1-backed atomic global key rotation, key/model success and failure statistics, median and p95 latency, and first-audio latency for streaming turns.
- Removed per-learner daily API quotas. The CI quality gate now uses the same shared ten-slot key pool and enforces a 5% false-correction ceiling.
- Added 20 fixed voice benchmark phrases and provider comparison documentation.
- Added a Gemini Live 3.8 WebSocket prototype behind STREAMING_VOICE_ENABLED=false by default. It uses a server-side key pool, short-lived hashed one-time tickets, session resumption with key-slot affinity, audio streaming and post-session feedback.
- Added desktop, Android viewport and iPhone viewport Chromium E2E projects.
- Added Swiss privacy/legal checklist, learner pilot plan and pronunciation assessment validation plan.
- Production activation of streaming voice is intentionally withheld until a real-key integration test and physical-device acceptance pass. Native-speaker reference recordings and legal sign-off remain external prerequisites.
- The current D1 primary is WEUR with jurisdiction unset; the service is not Swiss-hosted.

### Verification
CI and deployment status recorded in docs/EXECUTION_STATE.md after the final workflow.

## [0.7.2] - 2026-12-17
### Change record
All ten learners and the Owner now use one shared Gemini key pool. Keys are never assigned to learners, and per-learner API quotas and spending partitions have been removed. The same shared-pool rule applies to future paid keys; learning progress remains separate per learner.

### Technical record
- Added additive D1 migration `0005_shared_pool.sql` and atomic global key rotation across Worker isolates.
- `/api/turn` and `/api/analyze` both use the same pool with sequential key fallback; diagnostics cannot interrupt fallback.
- Learner access-code UI/API no longer implies key assignment. Added model/key success and failure counts, median and p95 latency to diagnostics.
- Updated `AGENTS.md`, `docs/PLAN.md`, setup guide and DE/RU specifications.
- Verification: CI run pending. Provider costs are not estimated because billing data is not yet available from the current API integration.
## [0.7.1] - 2026-12-17
### Change record
Replies now ask gemini-3.1-flash-lite first: in the 0.7.0 check the previous first model was often too slow (Owner decision).
### Technical record
- Cascade order swapped in wrangler.toml and CI, so the quality gate runs again before deploy. Live: CI run 50083864362 PASS, quality detected 100%, false alarms 2%, unanswered 10%, median turn 1298 ms (6 turns).

## [0.7.0] - 2026-12-17
### Change record
Ten modules with scenarios and vocabulary; replies no longer wait for a slow model; the quality set grew to 100 sentences. Unused books and material moved to the `archive` branch (commit 5f03a45).
### Technical record
- `askModels` sends a second request after 2.5 s (5 s for feedback) and retries the first model; timing per turn in the diagnostics; CI reports median latency. Build sources moved to `app/data/sources`. The quality job is skipped only for an already passed set of files. 50 unit and 8 browser tests PASS locally; live: CI run 50076066692 PASS, quality detected 100% and false alarms 2% on 100 sentences, median turn 3465 ms (6 turns).

## [0.6.1] - 2026-12-17
### Change record
Quick flashcard reviews no longer run into the request limit; long typed answers and late feedback are handled; documentation matches the product.
### Technical record
- Rate limit 240 a minute, 500-character input, larger analysis body, stale feedback ignored.

## [0.6.0] - 2026-12-17
### Change record
The app can be installed on a phone or tablet and its pages open without a connection; a ten-minute conversation with dropped connections is tested.
### Technical record
- `sw.js` (network first, never `/api/`), manifest and icons, `test/long-session.test.ts`, `e2e/offline.spec.ts`, Actions v5. 47 unit and 8 browser tests PASS locally.

## [0.5.1] - 2026-12-17
### Change record
The first live evaluation blocked 0.5.0 (CI run 50062573228: detection 100%, false alarms 15%). A second check of every correction was added; the gate is unchanged.
### Technical record
- `src/analysis.ts` (`analyse`, used by the route and the gate). Live result: CI_PENDING.

## [0.5.0] - 2026-12-17
### Change record
A quality gate checks the feedback on 40 reference sentences (20 with a seeded error) before every deployment.
### Technical record
- `data/eval.json`, `test/eval/`, CI job `quality`; gate: detection at least 80%, false alarms at most 10% (target 5%); unanswered above 20% is inconclusive. Live result: CI_PENDING.

## [0.4.0] - 2026-12-17
### Change record
After a live conversation the learner gets corrections and a short summary in Russian; mistakes join the lessons and the next scenario follows from earlier results.
### Technical record
- `/api/analyze`, `src/analysis.ts` (corrections must quote the learner), migration `0004_analysis.sql`, one result per session id; tests PASS locally with fake model answers.

## [0.3.0] - 2026-12-17
### Change record
Lessons by topic with spaced repetition and progress for each learner; a learner can delete their data. 86 missing Russian (and German) equivalents were added by the assistant and are marked `translated`.
### Technical record
- `/study.html`, `src/study.ts` (ts-fsrs), `/api/lesson`, `/api/review`, `/api/progress`, `/api/forget`, migration `0003_study.sql`, `data/translations.json`; unit, API and browser tests PASS locally.

## [0.2.2] - 2026-12-17
### Change record
`APP_PASSPHRASE` may now be 10 characters or longer (Owner request). Learner codes changed once: reissue them from `/learners.html`.
### Technical record
- Access codes are keyed with the passphrase and the Owner's `GEMINI_API_KEY`, so a code cannot be used to guess the passphrase offline; replacing either secret replaces all codes.
- CI run 50058908630 failed on an incomplete commit (3282bc3); nothing was deployed from it.

## [0.2.1] - 2026-12-17
### Change record
Up to ten learners: each uses their own Gemini key through a personal access code (the Owner sees the codes on `/learners.html`). Every deployment now checks all keys and runs a typed and a spoken turn in production.
### Technical record
- `src/learners.ts`, `/api/learners`, 300 turns a day per learner; the Worker receives `GEMINI_API_KEY` and `_1`-`_9`.
- Keys are not pooled. Changing `APP_PASSPHRASE` replaces every code.

## [0.2.0] - 2026-12-17
### Change record
Live dialogue on Gemini behind a passphrase: speak or type, the coach answers in Swiss Standard German and the browser can read it aloud. Without the secrets the simulator stays. The Owner reported that the native speaker marked the review page "Richtig"; its 217 dialect entries are recorded as approved.
### Technical record
- `/api/turn`, `src/gemini.ts` (model cascade), `src/access.ts` (passphrase, 300 turns a day), rate limit, migration `0002_usage.sql`, `live-transport.js`, `wav.js`; deploy passes `GEMINI_API_KEY` and `APP_PASSPHRASE` to the Worker and checks the models.
- Approved entries without a Russian explanation are not taught until one is added.
- Only `GEMINI_API_KEY` is used; the numbered keys are not (per-project limits must not be circumvented).
- Real Gemini answers are `NOT_RUN` until the first deployment with the secrets.

## [0.1.4] - 2026-12-17
### Change record
First automatic deployment succeeded (0.1.3, CI run 50046278219). Added a practice simulator: scenario choice, typed or spoken turns with local end-of-speech detection, reconnect, 10-minute limit. Replies are scripted; speech is not recognised.
### Technical record
- `app/public/talk.*`, `session.js`, `mock-transport.js`, `vad.js`, `/api/scenarios`; unit and browser tests; smoke check covers the new files.

## [0.1.3] - 2026-12-17
### Change record
First version of the language base: 421 records from textbook v4 and the checked glossary, each with a source and a reliability label; four technical scenarios; an offline review page for a native speaker from Chur.
### Technical record
- `app/data/`, `app/scripts/import-lexicon.mjs`, `app/src/lexicon.ts` (teaching rules), `app/review/`; CI checks that generated data is current, and checks the token for D1 access before deploying.
- Known limits: nothing is reviewed by a native speaker; scenarios are unreviewed; the DE-RU phrase book is not imported because its origin is unknown; the app does not use the data yet. First automatic deployment failed: Cloudflare token without D1 access (error 7403).

## [0.1.2] - 2026-12-17
### Change record
Owner approved `docs/PLAN.md` and three decisions: technical dialect = Swiss Standard German terms inside verified Churerdeutsch sentences; deploy through GitHub Actions; English UI. Added diagnostics (health with database check, client error and timing log, report page, microphone test) and automatic deployment with rollback and a daily monitor.
### Technical record
- `app/` (diagnostic log in D1 `jobsprache-db`, CSP headers, lint, browser tests, single version source, dependencies upgraded: npm audit 0 findings), `.github/workflows/ci.yml`, `monitor.yml`, `AGENTS.md`, `README.md`, `docs/`.
- Superseded rules: AGENTS 3.1/3.3 (LiveKit, Swiss residency) deferred; 70% technical content is now 80%; README language is English; no new copies in `archive/`.
- Local: lint, typecheck, 8 unit tests, 2 browser tests, smoke check PASS. Deployment NOT_RUN until the `CLOUDFLARE_API_TOKEN` secret exists.

## [0.1.1] - 2026-12-17
### Added
- MVP app skeleton `app/` (Cloudflare Worker, `/api/health`, placeholder page, default `APP_MODE=mock`), CI job `app-mvp-checks`, `docs/SETUP_MVP.md`.
- Technical record: local `tsc` and `vitest` PASS (3 tests); CI_PENDING; Worker `jobsprache-mvp` deployed via Cloudflare connector (mock mode); public URL check from the sandbox is pending network allowance. Owner decisions recorded: Cloudflare yes, LiveKit and Swiss-only residency deferred (supersedes AGENTS §3.1/§3.3 for the personal MVP only), paid keys later.

## [Unreleased-plan] - 2026-12-17
### Added
- `docs/PLAN_MVP.md`: contradictions and risks review, first vertical slice (single-user MVP on Cloudflare Workers + OpenAI Realtime over WebRTC + Haiku memory) and an 8-step plan. Copy in `archive/docs/PLAN_MVP.md`.
- Technical record: documentation only, no code. LiveKit, pgvector, Wav2Vec2 and MediaPipe are deferred pending Owner approval of the plan.

## [0.1.0] - 2026-12-09
### Added
- Initial repository governance (`AGENTS.md`) tailored for tablet Navigator workflow and Swiss `revDSG` compliance.
- Project roadmap (`docs/ROADMAP.md`), session checkpoint (`docs/EXECUTION_STATE.md`), and bilingual technical specifications (`docs/ki_jobsprache_gr_de.md`, `docs/ki_jobsprache_gr_ru.md`).
- Automated offline CI workflow (`.github/workflows/ci.yml`) with static checks and `Zero-Biometrics` camera privacy guard.
