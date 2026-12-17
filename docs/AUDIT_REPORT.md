# Project audit — 17 December 2026

## Scope

Reviewed the main-branch tree, README/AGENTS/CHANGELOG, plans and operational docs, legal/pilot/voice/streaming documents, Worker routes, authentication, Gemini key-pool logic, analysis and learning logic, D1 migrations, data files, tests, package configuration and GitHub Actions. Production claims were checked against the workflow logs. This is a repository/operational review, not a penetration test, legal opinion, native-speaker certification or physical-device test.

## Executive summary

**Version 0.7.4 is deployed and its verified release pipeline passed. The learner pilot is not ready or authorised.** The previous false-correction regression is fixed: the latest live quality run on 100 sentences (50 seeded errors, 50 clean) reported 100% detection, 0% false alarms and 0% unanswered.

### Verified release

- Version 0.7.4 application source commit: e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa. Documentation-only deployments can advance the runtime GIT_SHA without changing the application version.
- GitHub Actions run: 50127149938; all four jobs passed, including deploy and production smoke check. Rollback was skipped.
- 70 unit tests and 27 Chromium E2E tests passed; data check, lint, typecheck and Wrangler dry-run passed.
- Dependency audit: 0 vulnerabilities.
- Production diagnostic exercised GEMINI_API_KEY_1 through GEMINI_API_KEY_9 successfully. The base GEMINI_API_KEY slot was not shown; do not assume all ten slots are configured.
- Six live turns passed (five typed, one spoken). Median total turn latency was 2,019 ms; slowest 3,893 ms. Target is below 1,000 ms. This is total turn time, not first-audio latency.
- STREAMING_VOICE_ENABLED=false. Production D1 primary is WEUR (Western Europe), not Switzerland.

## Inventory

| Area | Current state |
|---|---|
| Runtime | Cloudflare Worker and PWA assets; deployed and smoke-verified |
| Database | Cloudflare D1; migrations 0001–0007; migration 0007 adds atomic analysis claims and awaits 0.7.5 deployment |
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

### Owner-owned pre-use prerequisite — Privacy/legal and pilot readiness

D1 is WEUR with jurisdiction unset; this is not Swiss data residency. The Owner is responsible for legal/privacy review, processor contracts, cross-border transfer decisions, notices/consent, learner-age requirements, retention/deletion policy and pilot go/no-go before other people use the app. These are not engineering tasks and do not pause technical work.

### Owner-owned pre-use prerequisite — Native-speaker language and voice validation

The current data contains 538 records: 217 dialect records marked approved, 321 Standard German records with review=none, and 103 dialect-only records without a Standard German equivalent. The 217 approvals are recorded as reported by the Owner; this audit did not independently re-review them. Authentic native-speaker recordings and linguistic approval are the Owner's responsibility before external use. Technical tooling, data validation and regression tests remain engineering work.

### Resolved in 0.7.5 — Node engine mismatch

The 0.7.4 CI run used Node 22 while ts-fsrs@6.0.1 declares Node >=24; npm emitted EBADENGINE. Tests passed, but the declared engine requirement was not met. CI was updated to Node 24 in commit 25cf129b216a17a49ca0427e17c169c29a78edd8. Confirm that follow-up run and the run after documentation commits are green before closing this item.

### Owner decision — Provider smoke release policy

The post-deploy Gemini key/model/turn diagnostic step in .github/workflows/ci.yml has continue-on-error=true. Its failures warn but do not roll back a healthy Worker. The separate quality gate is blocking and passed. Whether a provider smoke failure should block/roll back deployment is a release-policy decision for the Owner. The current workflow warns but does not roll back a healthy Worker; no policy change is made without that decision.

### Resolved and deployed in 0.7.5 — Concurrent analysis/review idempotency

Version 0.7.5 adds a D1 `analysis_claims` table with expiring single-flight claims before Gemini calls, claim-guarded transactional persistence, and card updates conditional on the unique review insert. Concurrent analysis and review regression tests passed in CI; 0.7.5 is deployed.

### Deferred product definition — Proficiency-level adaptation

There is no implemented/verified proficiency-level placement or progression model. This requires a product definition from the Owner and is deferred; it is not an active technical blocker.

### Resolved and deployed in 0.7.5 — Request byte limit

Version 0.7.5 reads request bodies as bounded byte streams before decoding with a fatal UTF-8 decoder, cancels oversized bodies, and has a multibyte emoji boundary regression test. All tests passed and 0.7.5 is deployed.

### Owner-owned publication prerequisite — Copyright and source rights

Moving unused original books and the transcription tool to the archive branch does not remove historical copies from main or its Git history. In addition, two importer input files remain tracked under app/data/sources. The Owner determines and confirms licence/redistribution rights before any public release. Once rights are confirmed, technical Git-history cleanup is an engineering task; until then, keep the repository private.

### P3 — Operational hardening

- main is not branch-protected on the current GitHub plan.
- Monitor issue create/comment/recovery logic is extracted and its mocked workflow tests passed in `50150593781`; scheduled production alert delivery still requires a real monitor event.
- Extended provider-specific secret scan is implemented and passed workflow `50150593781`.
- Review diagnostic message allowlists and retention before the pilot.

## Owner responsibility boundary

The Owner explicitly owns all non-technical readiness matters: native-speaker/language sign-off, legal and privacy review, processor contracts, data-location acceptability, participant notices and consent, learner-age requirements, licensing/rights decisions, provider selection or paid-service approvals, and the decision to start a learner pilot. The Owner will resolve these before external use. They are not pending engineering tasks and must not pause technical development. Real-device tests requiring Owner-held hardware or credentials are coordinated with the Owner; deterministic protocol and browser automation remain engineering work.

## Documentation corrections made

- EXECUTION_STATE.md: replaced stale text claiming the quality evaluation was pending and deployment blocked with the verified deployment, quality result and remaining gates.
- ROADMAP.md: corrected Stage 0 from 0.7.3 to 0.7.4 and added measured production facts.
- PLAN.md: removed stale progress through 0.7.2 and stale future tense around the already implemented streaming prototype; clarified acceptance work and backlog.
- SETUP_MVP.md: updated expected version to 0.7.4 and documented current production checks and limitations.
- CHANGELOG.md: the 0.7.4 verification record includes the successful production run; 0.7.5 technical changes await CI/deploy verification.
- AGENTS.md and both long-term specifications: clarified that the German/Russian v5.1 documents are a future concept, not evidence of current camera, Swiss hosting, LiveKit or pronunciation features.

Historical CHANGELOG entries describing per-learner keys are intentionally historical; they must not be rewritten as if the old releases had today's shared-pool policy. Current policy is authoritative in README, AGENTS, PLAN, ROADMAP, setup and this report.

## Prioritised technical work remaining

1. Complete 0.7.5 CI on Node 24, including the new migration, concurrency tests, UTF-8 boundary test and browser suite; verify deployment.
2. Use talk.first_audio, talk.reply and turn.model measurements to profile and reduce latency below target without weakening quality or silently multiplying provider spend.
3. Continue deterministic Gemini Live protocol tests and reliability hardening; keep production streaming disabled pending Owner-coordinated acceptance.
4. Improve automated monitor/alert-path tests, secret scanning and health/migration checks.
5. Expand automated language-quality regression coverage for ASR noise, technical safety language and accepted variants without weakening thresholds.
6. Review and fix additional issues exposed by CI and production diagnostics.

## Conclusion

The 0.7.4 baseline is deployed. Version 0.7.5 contains technical hardening whose CI/deploy result is pending. The learner pilot is a separate Owner decision. Engineering continues independently on performance, reliability, protocol tests and automated quality; Owner-owned legal, linguistic, rights and participant-readiness items are pre-use responsibilities, not development blockers.