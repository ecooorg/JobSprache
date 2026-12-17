# Work plan

Approved by the Owner on 2026-12-17. Priorities: full functionality, reliable algorithms and code, quality of results, response speed, automatic diagnostics, automated development.

## Owner decisions

1. Technical dialect: technical terms in Swiss Standard German inside sentences with verified Churerdeutsch pronunciation and grammar.
2. Deployment through GitHub Actions, only after required checks pass.
3. English UI; learning content in German and dialect; explanations in Russian.
4. **Gemini credentials and quotas:** all learners and the Owner use the same global pool of every configured Gemini key. No learner owns a key or has an individual quota/budget. Fallback tries the remaining keys. The same policy applies to future paid keys; do not introduce per-learner isolation or spending caps without a new explicit Owner decision. Learning progress remains separated by learner.
5. Learners begin only after the product is complete and fully tested and the Owner authorises the pilot.

## Stages and current status

| # | Stage | Current state | Remaining acceptance work |
|---|---|---|---|
| 0 | Order and automation | Implemented; 0.7.4 deployed; CI gates and rollback workflow active. | Confirm the Node 24 CI alignment; consider branch protection when the GitHub plan permits it. |
| 1 | Diagnostics | Implemented: health/database checks, client error and latency log, report page, daily monitor, D1-backed global key rotation and per-key/model statistics. | Improve production latency visibility and alerting; verify monitor's issue-creation path operationally. |
| 2 | Language base | 538 sourced records, 10 scenarios, lessons and native-speaker review page. 217 dialect records approved; 321 Standard German records remain `review=none`; 103 dialect-only records have no Standard German equivalent. | Native-speaker review of remaining Standard German records, translations and all dialect forms; verify technical vocabulary and accepted variants. |
| 3 | Voice selection | Provider benchmark and 20 fixed phrases prepared. | Record authentic native Churerdeutsch samples; run blind listening and score latency, quality and real provider cost; Owner chooses provider. |
| 4 | Voice dialogue | Turn-by-turn Gemini path deployed; Gemini Live WebSocket prototype, one-time tickets and session-resumption code implemented behind a disabled flag. | Real-key end-to-end Live test, reconnect/session-resumption test, 10-minute stability and physical Android/iOS acceptance. Keep turn-by-turn fallback. |
| 5 | Learning algorithms | Implemented: strict-schema analysis, second examiner, retry/fallback, deduplication, FSRS, learner progress, Russian feedback, mistake-driven repetition and next-scenario selection by prior term coverage. | Proficiency-level placement/adaptation is not implemented or verified; add a defensible level model and tests if it remains in scope. Monitor quality in real learner-like conversations. |
| 6 | Quality control | Implemented: 100 reference sentences (50 seeded errors, 50 clean), live Gemini gate. Latest verified result: 100% detection, 0% false alarms, 0% unanswered. | Expand evaluation for dialect variants, technical safety language and speech-recognition noise without weakening existing thresholds. |
| 7 | Extension | PWA/offline shell and desktop/mobile-viewport Chromium E2E projects implemented. | Physical-device tests, validated pronunciation assessment, Swiss privacy/legal decision, pilot and Owner sign-off. Avatar remains last priority. |

## Targets (not measurements)

| Metric | Target |
|---|---|
| Median time to first reply audio | < 1,000 ms, later < 550 ms |
| Successful connections | >= 99% |
| Forbidden dialect forms | 0 |
| Seeded errors detected | >= 80% |
| False corrections | <= 5% |
| Unanswered evaluation items | <= 20% |

The latest production smoke measured a 2,019 ms median total turn time over six turns. This is above the <1,000 ms target and is not a first-audio measurement; do not report it as meeting the latency goal.

## Known risks and constraints

- No technical Churerdeutsch words were found in primary sources; native-speaker review is required.
- Whisper transcripts are close to Standard German and are not a dialect corpus.
- Voice cost per minute depends strongly on session length. All learners intentionally share all provider keys and quotas; there are no per-learner limits or budget partitions. Provider billing and legal terms remain applicable.
- Unused original books and the transcription tool were moved to the `archive` branch. Two source files remain in `app/data/sources` as importer inputs; their licensing/redistribution rights and historical copies must be checked before any public release.
- The current D1 primary is WEUR, not Switzerland. No Swiss-hosting claim is permitted.
- The current CI workflow previously used Node 22 although `ts-fsrs@6.0.1` declares Node >=24; CI was updated to Node 24 and that follow-up run must be confirmed green.
- The provider diagnostic step after deploy is marked `continue-on-error`; a provider smoke failure warns but does not itself roll back the Worker.
- `main` is not branch-protected on the current GitHub plan.

## Verified 0.7.4 release snapshot (17 December 2026)

GitHub Actions run `50127149938` for application source commit `e5ab4eba7fbf7ee854a47be705f68f9b9c8327fa` passed the structure/privacy/secret gates, lint, typecheck, data check, 62 unit tests, dependency audit (0 vulnerabilities), 27 Chromium E2E tests, Wrangler dry-run, live quality evaluation and deployment smoke check. The live quality result was 100% seeded-error detection, 0% false alarms and 0% unanswered on 100 sentences. Nine numbered Gemini slots were successfully exercised; the base slot was not shown in the provider diagnostic output. Six live turns passed with a 2,019 ms median total turn time.

The production feature flag remains `STREAMING_VOICE_ENABLED=false`. The D1 primary is WEUR. See `docs/EXECUTION_STATE.md` and `docs/AUDIT_REPORT.md` for the full operational snapshot and follow-up priorities.

## Remaining work — no artificial completion claims

1. **Performance:** profile model cascade, hedging and request path; measure first-token/first-audio separately from total turn time; reduce median latency below 1,000 ms without lowering quality.
2. **Streaming voice:** run controlled Owner-only real-key tests, validate Gemini Live session resumption and reconnect, interruptions, text fallback and 10-minute stability; keep the feature flag off until accepted.
3. **Physical devices:** test Android Chrome and iOS Safari microphones, speakers, Bluetooth, permissions, backgrounding and network interruptions.
4. **Language quality:** record authentic Churerdeutsch reference audio for all 20 phrases; obtain native-speaker listening scores; review the 321 Standard German entries and all translations/dialect forms.
5. **Privacy/legal:** complete Swiss legal review, provider DPAs/subprocessors/retention/location assessment, privacy notice, consent, deletion/retention and learner-age requirements.
6. **Pilot:** after all gates above, run the two-week pilot for up to ten learners only after explicit Owner approval.
7. **Publication hygiene:** remove third-party copyrighted books/source material from Git history before making the repository public.
8. **Learning algorithm:** implement and validate proficiency-level placement/adaptation if it remains in scope.
9. **Operational hardening:** decide whether provider smoke checks should block deployment, improve alert/monitor verification, and enable branch protection when available.

Historical milestones 0.3.0–0.7.4 are recorded in `CHANGELOG.md`; the detailed current state is in `ROADMAP.md`.