# Project audit — 17 December 2026

## Scope

Reviewed the main-branch tree, README/AGENTS/CHANGELOG, plans and operational docs, legal/pilot/voice/streaming documents, Worker routes, authentication, Gemini key-pool logic, analysis and learning logic, D1 migrations, data files, tests, package configuration and GitHub Actions. Production claims were checked against the workflow logs. This is a repository/operational review, not a penetration test, legal opinion, native-speaker certification or physical-device test.

## Executive summary

**Version 0.7.8 is deployed (run `50242847418`): global cooldown for shared Gemini keys after repeated 429/auth failures.** The Owner is responsible for all legal, linguistic, rights, consent and pilot-readiness matters before external use; these do not block technical development. The live quality run on 100 sentences (50 seeded errors, 50 clean) reported 98% detection, 0% false alarms and 0% unanswered.

### Verified release

- Version 0.7.7 source commit `376498470df5531c4dd9c28e4e59fe7456b1bffc`; GitHub Actions run `50158588816` passed structure/privacy/secret gates, app checks, dependency audit, browser tests, migration, deployment and production smoke. The extended security run `50158588789` passed. The provider diagnostic was warning-only and reported a six-turn median of 1,006.5 ms and a 5,203 ms slowest turn.
- Version 0.7.6 release commit: `c7eed6036d6ceb0a2fbd63fa33aa1d7c914c5b2b`; GitHub Actions run `50152816263` passed all four jobs. The previous 0.7.5 release is recorded in CHANGELOG.md.
- GitHub Actions run: `50152816263`; all four jobs passed, including deployment and production smoke. The Worker smoke passed; the optional provider diagnostic was warning-only.
- 71 unit tests and 27 Chromium E2E tests passed; data check, lint, typecheck and Wrangler dry-run passed.
- Dependency audit: 0 vulnerabilities.
- Numbered Gemini slots GEMINI_API_KEY_1 through GEMINI_API_KEY_9 passed. The base GEMINI_API_KEY returned HTTP 429 for gemini-3.5-flash-lite; global fallback remained available and all six live turns succeeded. Treat this as a per-key/model rate-limit warning, not a deployment failure.
- The 0.7.6 production smoke passed six turns (five typed, one spoken): 1,519, 1,050, 946, 1,726, 2,635 and 1,637 ms. Correct median is 1,578 ms; slowest 2,635 ms. This is total turn time, not first-audio latency; browser speech-synthesis start is separately instrumented as talk.first_audio. The sample is small and remains above the <1,000 ms target.
- STREAMING_VOICE_ENABLED=false. Production D1 primary is WEUR (Western Europe), not Switzerland.

## Inventory

| Area | Current state |
|---|---|
| Runtime | Cloudflare Worker and PWA assets; deployed and smoke-verified |
| Database | Cloudflare D1; migrations 0001–0007; migration 0007 atomic analysis claims applied in 0.7.5 deployment |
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

The 0.7.6 production smoke had six total-turn round-trip observations with a corrected median of 1,578 ms. This is not first-audio latency and cannot be compared directly with the <1,000 ms first-audio target. The old smoke script used the upper-middle element for even sample sizes; 0.7.7 corrects this. Per-model attempt timings are now available in diagnostics. Collect a larger `talk.first_audio` sample and profile request, model and TTS phases; optimise without weakening quality or silently increasing parallel provider spend.

### Technical implementation / Owner-coordinated acceptance — Streaming and physical devices

The Gemini Live proxy exists behind `STREAMING_VOICE_ENABLED=false`. Strict subprotocol validation, ticket-expiry and resume-token parsing tests are implemented. The turn-by-turn session now cancels timed-out/stopped HTTP requests before retry; additional streaming-protocol reconnect/interruption/fallback coverage remains engineering work. Real-provider session acceptance and physical Android/iOS microphone, Bluetooth, backgrounding and network tests require Owner-coordinated credentials/devices. Keep turn-by-turn fallback and do not enable streaming until acceptance.

### Owner-owned pre-use prerequisite — Privacy/legal and pilot readiness

D1 is WEUR with jurisdiction unset; this is not Swiss data residency. The Owner is responsible for legal/privacy review, processor contracts, cross-border transfer decisions, notices/consent, learner-age requirements, retention/deletion policy and pilot go/no-go before other people use the app. These are not engineering tasks and do not pause technical work.

### Owner-owned pre-use prerequisite — Native-speaker language and voice validation

The current data contains 538 records: 217 dialect records marked approved, 321 Standard German records with review=none, and 103 dialect-only records without a Standard German equivalent. The 217 approvals are recorded as reported by the Owner; this audit did not independently re-review them. Authentic native-speaker recordings and linguistic approval are the Owner's responsibility before external use. Technical tooling, data validation and regression tests remain engineering work.

### Resolved in 0.7.5 — Node engine mismatch

The 0.7.4 CI run used Node 22 while ts-fsrs@6.0.1 declares Node >=24; npm emitted EBADENGINE. CI now uses Node 24 and the 0.7.5 release run passed without the engine mismatch.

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
- ROADMAP.md: updated Stage 0 to 0.7.5 and added measured production facts.
- PLAN.md: removed stale progress through 0.7.2 and stale future tense around the already implemented streaming prototype; clarified acceptance work and backlog.
- SETUP_MVP.md: updated expected version to 0.7.5 and documented current production checks and limitations.
- CHANGELOG.md: records the fully verified 0.7.5 release and production diagnostics.
- AGENTS.md and both long-term specifications: clarified that the German/Russian v5.1 documents are a future concept, not evidence of current camera, Swiss hosting, LiveKit or pronunciation features.

Historical CHANGELOG entries describing per-learner keys are intentionally historical; they must not be rewritten as if the old releases had today's shared-pool policy. Current policy is authoritative in README, AGENTS, PLAN, ROADMAP, setup and this report.

## Prioritised technical work remaining

1. 0.7.8 CI, D1 migration and deployment are verified (run `50242847418`). Observe whether global cooldown after repeated key-level 429/auth failures reduces failed attempts; use talk.first_audio, talk.reply, turn.model and turn.attempt measurements to reduce total turn latency below 1,000 ms without weakening quality or silently multiplying provider spend.
2. Continue deterministic Gemini Live reconnect/session-resumption, interruption and fallback tests; keep production streaming disabled pending Owner-coordinated acceptance.
3. Observe the production monitor's issue create/comment/recovery path in a controlled failure/recovery event.
4. Continue health/migration and secret-scanning hardening; consider branch protection when repository permissions allow.
5. Expand automated language-quality regression coverage for ASR noise, technical safety language and accepted variants without weakening thresholds.
6. Review and fix additional issues exposed by CI and production diagnostics.

## Conclusion

Version 0.7.6 is deployed and all four release jobs passed; live quality was 98% detection, 0% false alarms and 0% unanswered. The six-turn corrected median was 1,578 ms and remains above target. Version 0.7.7 adds request cancellation and correct median reporting; remaining engineering priorities are latency, streaming protocol resilience and operational monitoring. The Owner handles legal, linguistic, rights and participant-readiness items before external use; they do not block development.