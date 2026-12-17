# Work plan

Approved by the Owner on 2026-12-17. Priorities: full functionality, reliable algorithms and code, quality of results, response speed, automatic diagnostics, automated development.

## Decisions
1. Technical dialect: technical terms in Swiss Standard German inside sentences with verified Churerdeutsch pronunciation and grammar.
2. Deployment through GitHub Actions, only after all checks pass.
3. English UI; learning content in German and dialect; explanations in Russian.
4. **Gemini credentials and quotas:** all learners and the Owner use the same global pool of every configured Gemini key. No learner owns a key or has an individual quota/budget. Fallback tries the remaining keys. The same policy applies to future paid keys; do not introduce per-learner isolation or spending caps without a new explicit Owner decision. Learning progress remains separated by learner.
## Stages
| # | Stage | Scope | Done when |
|---|---|---|---|
| 0 | Order and automation | Docs match decisions, clean dependencies, lint, one version source, auto-deploy with rollback | A change in `main` reaches production or rolls back by itself |
| 1 | Diagnostics | Health with checks, client error and latency log, report page, daily monitor that opens an issue, browser tests | The cause of a failure is visible without screenshots |
| 2 | Language base | One record format (DE, RU, dialect, topic, source, label, reviewer), import of glossaries, lessons v4 and phrases with schema, duplicate and conflict checks, technical scenarios, native-speaker review page | Every word shown has a source and a status |
| 3 | Voice selection | Same phrase set across Gemini Live 3.8, OpenAI Realtime/GPT-Live and Suisse Speech voice-agent plus STT/TTS pipeline; measure latency, cost, dialect quality and technical terms | Choice made from a measurement table and the Owner's listening test |
| 4 | Voice dialogue | Full mock simulator first, then turn-by-turn Gemini dialogue (Owner decision 2026-12-17), later Gemini Live WebSocket proxy with server-held shared-pool keys, transcript, reconnect/session resumption, text fallback, passphrase, PWA; no per-learner API quota or budget partition | 10-minute conversation without drops; latency measured on every turn |
| 5 | Learning algorithms | Session analysis with strict schema, retry and deduplication; FSRS spaced repetition; level and scenario selection; feedback in Russian; progress | The next lesson is built from earlier results |
| 6 | Quality control | Reference dialogues with seeded errors; detection, false-correction and forbidden-form metrics on every prompt, model or vocabulary change | A regression blocks the release |
| 7 | Extension | Pronunciation scoring (only with a verified model and reference audio), real-device acceptance, Swiss data-residency decision and legal review; avatar last | After a week of real use |

## Targets (not measurements)
| Metric | Target |
|---|---|
| Median time to first reply audio | < 1000 ms, later < 550 ms |
| Successful connections | >= 99% |
| Forbidden dialect forms | 0 |
| Seeded errors detected | >= 80% |
| False corrections | <= 5% |

## Known risks
- No technical Churerdeutsch words were found in primary sources; native-speaker review is required.
- Whisper transcripts are close to Standard German and are not a dialect corpus.
- Voice cost per minute depends strongly on session length. All learners intentionally share all provider keys and quotas; there are no per-learner limits or budget partitions. Provider billing and legal terms remain applicable.
- Third-party books and source material moved to the `archive` branch (2026-12-17); they remain in the Git history of `main`, which must be cleaned before any publication.
- `main` cannot be branch-protected on the current GitHub plan.

## Current state (2026-12-17, version 0.7.3)
Stages 0, 1, 5 and 6 are implemented. Stage 2 contains 538 records with source and Russian explanation; 217 dialect records are marked approved, 321 Standard German records have review status `none`, and 103 dialect-only records intentionally have no Standard German equivalent. There are 10 scenarios and 100 evaluation sentences (50 seeded errors, 50 clean). Stage 3 has a documented provider benchmark (VOICE_BENCHMARK.md) and 20 fixed phrases, but listening/native-speaker scoring is pending. Stage 4 has a Gemini Live WebSocket proxy and browser client behind STREAMING_VOICE_ENABLED (STREAMING_DESIGN.md), with one-time hashed tickets and session resumption; the flag remains false by default until a real-key session, reconnect/session-resumption and device checks pass. Any of the ten key slots can activate live mode; no slot is reserved for the Owner, and learner codes are derived from APP_PASSPHRASE rather than a Gemini key. Stage 7 has desktop, Android-viewport and iPhone-viewport Chromium E2E projects; physical Android/iOS microphone tests remain open. Swiss privacy/legal review, native-speaker listening/recording and the learner pilot remain gated. See LEGAL_REVIEW_CHECKLIST.md, PILOT_PLAN.md and PRONUNCIATION_EVALUATION.md. Learners start only after the product is complete and fully tested (Owner decision).

## Automated backlog (no people needed)
Done in this order; each step ships through CI with its own tests.

| Version | Work | Verified by |
|---|---|---|
| 0.3.0 | Missing Russian explanations, topic lessons, spaced repetition (FSRS), progress per learner, data deletion | Unit, API and browser tests |
| 0.4.0 | Analysis after a conversation (strict schema, retry, deduplication), feedback in Russian, mistakes go into repetition, next scenario from earlier results | Unit and API tests with fake model answers |
| 0.5.0 | Reference dialogues with seeded errors; detection, false-correction and forbidden-form metrics; a regression blocks the deployment | Live evaluation in CI |
| 0.6.x | Installable app, offline shell, latency in the report, 10-minute session test, CI upkeep | Browser and unit tests |
| later | Streaming speech-to-speech, more modules and scenarios | Needs a model choice and a listening test |

Status 2026-12-17: 0.3.0 to 0.7.2 are built. The remaining automated work is the streaming voice prototype, device simulation and additional benchmark instrumentation.

## Next automated candidates
1. Capture native-speaker recordings for the 20 fixed phrases in `app/data/voice-eval.json` (requires a consenting speaker; no synthetic audio may substitute).
2. Validate the feature-flagged Gemini Live proxy with a real shared-pool key; add session resumption/reconnect and test the 10-minute session target.
3. Complete physical Android/iOS microphone tests, native-speaker voice scoring and the legal pre-pilot checklist.

Done in 0.7.0: ten modules, 100 reference sentences, a parallel second request when a model is slow. In 0.7.2: D1-backed global Gemini key rotation, no learner quotas, per-key/model diagnostics and a 5% false-correction gate. In 0.7.3: ten learner codes over the same ten unprivileged key slots, passphrase-derived access codes, streaming WebSocket prototype with one-time tickets/session resumption, 20-phrase voice benchmark, mobile viewport E2E, and legal/pilot/pronunciation plans.

## Needs people (not scheduled yet)
Native-speaker check of all dialect forms and translations once the product is complete (Owner decision), listening test for voices, pronunciation reference audio, pilot with learners, legal review, cleaning third-party books out of the Git history before publication.
