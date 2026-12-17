# Project audit — 17 December 2026

## Scope

Reviewed the main-branch tree, README/AGENTS/CHANGELOG, plans and operational docs, legal/pilot/voice/streaming documents, Worker routes, authentication, Gemini key-pool logic, analysis and learning logic, D1 migrations, data files, tests, package configuration and GitHub Actions. Production claims were checked against the workflow logs. This is a repository/operational review, not a penetration test, legal opinion, native-speaker certification or physical-device test.

## Executive summary

**Version 0.7.4 is deployed and its verified release pipeline passed. The learner pilot is not ready or authorised.** The previous false-correction regression is fixed: the latest live quality run on 100 sentences (50 seeded errors, 50 clean) reported 100% detection, 0% false alarms and 0% unanswered.

### Verified release

- Version 0.7.4 application source commit: e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa. Documentation-only deployments can advance the runtime GIT_SHA without changing the application version.
- GitHub Actions run: 50127149938; all four jobs passed, including deploy and production smoke check. Rollback was skipped.
- 62 unit tests and 27 Chromium E2E tests passed; data check, lint, typecheck and Wrangler dry-run passed.
- Dependency audit: 0 vulnerabilities.
- Production diagnostic exercised GEMINI_API_KEY_1 through GEMINI_API_KEY_9 successfully. The base GEMINI_API_KEY slot was not shown; do not assume all ten slots are configured.
- Six live turns passed (five typed, one spoken). Median total turn latency was 2,019 ms; slowest 3,893 ms. Target is below 1,000 ms. This is total turn time, not first-audio latency.
- STREAMING_VOICE_ENABLED=false. Production D1 primary is WEUR (Western Europe), not Switzerland.

## Inventory

| Area | Current state |
|---|---|
| Runtime | Cloudflare Worker and PWA assets; deployed and smoke-verified |
| Database | Cloudflare D1; migrations 0001–0006; migration 0006 applied |
| Authentication | Owner passphrase and up to ten HMAC-derived learner codes; IP rate limit |
| Gemini | One D1-rotated global key pool shared by Owner and all learners; no per-learner quota or key assignment |
| Dialogue | Turn-by-turn Gemini cascade, text/audio input, fallback |
| Feedback | Strict JSON analysis, exact-quote validation and second examiner |
| Learning | FSRS, learner-separated progress/cards/mistakes, Russian feedback, forget route |
| Diagnostics | Health, event log, report, per-key/model timing and daily monitor |
| Streaming | Gemini Live WebSocket proxy and one-time hashed tickets; implemented but disabled pending acceptance |
| Content | 538 sourced records, 10 scenarios, 100 quality sentences, 20 voice phrases |
| Browser | Offline PWA and desktop/mobile viewport Playwright projects; no physical-device acceptance yet |

## Findings and priorities

### P1 — Performance target is not met

The latest production smoke median is 2,019 ms against a target below 1,000 ms. The six-turn sample is small and measures total turn completion, not first audio. Instrument first model token/audio separately from total response time, profile the model cascade/network path, and re-measure on a larger fixed sample. Do not weaken the quality gate to improve speed.

### P1 — Streaming and real-device acceptance are incomplete

The Gemini Live proxy exists, but the feature flag remains false. Real-provider session resumption/reconnect has not been accepted. Chromium mobile viewports do not test physical microphone permissions, Bluetooth routing, speakers, app backgrounding or network transitions. Run controlled Owner-only real-key tests, verify interruption/reconnect/text fallback and a ten-minute session, then test Android Chrome and iOS Safari. Keep turn-by-turn fallback.

### P1 — Privacy/legal and pilot gates remain open

D1 is WEUR with jurisdiction unset; this is not Swiss data residency. Review Cloudflare/Google processing locations, subprocessors, contracts/DPAs, retention and cross-border transfers. Publish privacy notice and consent, resolve learner-age requirements, deletion/retention and incident response. Obtain qualified Swiss advice and explicit Owner sign-off before a learner pilot.

### P1 — Native-speaker language and voice validation remain open

The current data contains 538 records: 217 dialect records marked approved, 321 Standard German records with review=none, and 103 dialect-only records without a Standard German equivalent. The 217 approvals are recorded as reported by the Owner; this audit did not independently re-review them. The 20 voice phrases still need authentic native-speaker recordings and listening scores. Review the remaining Standard German records, translations, dialect forms and technical terms. Do not enable pronunciation scores before the separate validation plan is satisfied (at least 100 consented reference utterances and human-rating comparison).

### P2 — Node engine mismatch; workflow updated, verification pending

The 0.7.4 CI run used Node 22 while ts-fsrs@6.0.1 declares Node >=24; npm emitted EBADENGINE. Tests passed, but the declared engine requirement was not met. CI was updated to Node 24 in commit 25cf129b216a17a49ca0427e17c169c29a78edd8. Confirm that follow-up run and the run after documentation commits are green before closing this item.

### P2 — Provider smoke is non-blocking

The post-deploy Gemini key/model/turn diagnostic step in .github/workflows/ci.yml has continue-on-error=true. Its failures warn but do not roll back a healthy Worker. The separate quality gate is blocking and passed. Decide whether a provider smoke failure should block/roll back deployment, then align the release policy and docs.

### P2 — Concurrent analysis/review idempotency race

/api/analyze checks for a stored session before calling Gemini, then writes the session and mistakes. Two simultaneous requests for the same learner/session can both pass the initial read and both incur model cost; mistake counters may be incremented twice although the session row is unique. Review deduplication similarly checks the review id before the batch, while the card update can still run if a concurrent insert loses the INSERT OR IGNORE race. Make the claim/deduplication atomic in D1 before expensive work and make card mutation conditional on a successful unique review insert. Add concurrency tests.

### P2 — Proficiency-level adaptation is not implemented

Stage 5 includes level and scenario selection, but the current learner algorithm selects the next scenario using previous term coverage; there is no implemented/verified proficiency-level placement or progression model. Either define and implement that behavior with tests, or explicitly remove it from the accepted scope.

### P2 — Request byte limit is not a byte limit

Shared readJson compares raw.length to maxBytes. JavaScript string length counts UTF-16 code units, not UTF-8 bytes, so multibyte text can exceed the intended byte cap. The turn route already uses a UTF-8 byte count. Use TextEncoder().encode(raw).byteLength in readJson and add a multibyte boundary test.

### P2 — Copyright history must be cleaned before publication

Moving unused original books and the transcription tool to the archive branch does not remove historical copies from main or its Git history. In addition, two importer input files remain tracked under app/data/sources. Their licence/redistribution rights and all historical copies must be checked. The repository is private at audit time; do not publish it until rights are confirmed and history has been cleaned.

### P3 — Operational hardening

- main is not branch-protected on the current GitHub plan.
- Exercise the daily monitor's alert/issue-creation path and document who receives alerts.
- Expand secret scanning to cover provider-specific key formats and accidental credentials in all tracked artifacts.
- Review diagnostic message allowlists and retention before the pilot.

## Documentation corrections made

- EXECUTION_STATE.md: replaced stale text claiming the quality evaluation was pending and deployment blocked with the verified deployment, quality result and remaining gates.
- ROADMAP.md: corrected Stage 0 from 0.7.3 to 0.7.4 and added measured production facts.
- PLAN.md: removed stale progress through 0.7.2 and stale future tense around the already implemented streaming prototype; clarified acceptance work and backlog.
- SETUP_MVP.md: updated expected version to 0.7.4 and documented current production checks and limitations.
- CHANGELOG.md: the 0.7.4 verification record now includes the successful production run; the Node 24 follow-up CI result remains to be confirmed.
- AGENTS.md and both long-term specifications: clarified that the German/Russian v5.1 documents are a future concept, not evidence of current camera, Swiss hosting, LiveKit or pronunciation features.

Historical CHANGELOG entries describing per-learner keys are intentionally historical; they must not be rewritten as if the old releases had today's shared-pool policy. Current policy is authoritative in README, AGENTS, PLAN, ROADMAP, setup and this report.

## Remaining work in priority order

1. Confirm Node 24 CI and the post-documentation CI run are green.
2. Reduce measured turn latency; measure first-audio separately from total turn time.
3. Fix atomic idempotency for concurrent analysis/review requests, enforce UTF-8 byte limits and decide/implement proficiency-level adaptation.
4. Decide whether provider smoke failures should block deployment.
5. Complete real-key Gemini Live acceptance and physical Android/iOS audio/network tests; keep streaming disabled until passed.
6. Complete native-speaker review, authentic 20-phrase recordings and voice benchmark.
7. Complete Swiss privacy/legal review, provider terms, privacy notice, consent, retention/deletion and pilot readiness.
8. Obtain explicit Owner approval, then run the learner pilot.
9. Clean third-party copyrighted source material from Git history before public release.
10. Improve branch protection, monitoring verification and secret scanning when feasible.

## Conclusion

The 0.7.4 turn-by-turn application is deployed and the automated quality gate is green. The project is not complete and the learner pilot is not cleared. Immediate engineering priorities are performance, request/idempotency hardening and streaming/device acceptance; native-speaker and legal work remain external gates.