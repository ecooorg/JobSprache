# Work plan

Approved by the Owner on 2026-12-17. Priorities: full functionality, reliable algorithms and code, quality of results, response speed, automatic diagnostics, automated development.

## Decisions
1. Technical dialect: technical terms in Swiss Standard German inside sentences with verified Churerdeutsch pronunciation and grammar.
2. Deployment through GitHub Actions, only after all checks pass.
3. English UI; learning content in German and dialect; explanations in Russian.

## Stages
| # | Stage | Scope | Done when |
|---|---|---|---|
| 0 | Order and automation | Docs match decisions, clean dependencies, lint, one version source, auto-deploy with rollback | A change in `main` reaches production or rolls back by itself |
| 1 | Diagnostics | Health with checks, client error and latency log, report page, daily monitor that opens an issue, browser tests | The cause of a failure is visible without screenshots |
| 2 | Language base | One record format (DE, RU, dialect, topic, source, label, reviewer), import of glossaries, lessons v4 and phrases with schema, duplicate and conflict checks, technical scenarios, native-speaker review page | Every word shown has a source and a status |
| 3 | Voice selection | Same phrase set across OpenAI realtime models and Swiss speech services; measure latency, cost, dialect quality, technical terms | Choice made from a measurement table and the Owner's listening test |
| 4 | Voice dialogue | Full mock simulator first, then turn-by-turn Gemini dialogue (Owner decision 2026-12-17), later WebRTC with short-lived keys, transcript, reconnect, text fallback, passphrase, server-side minute and cost limits, PWA | 10-minute conversation without drops; latency measured on every turn |
| 5 | Learning algorithms | Session analysis with strict schema, retry and deduplication; FSRS spaced repetition; level and scenario selection; feedback in Russian; progress | The next lesson is built from earlier results |
| 6 | Quality control | Reference dialogues with seeded errors; detection, false-correction and forbidden-form metrics on every prompt, model or vocabulary change | A regression blocks the release |
| 7 | Extension | Pronunciation scoring (only with a verified model and reference audio), 10 modules, more learners, Swiss hosting, legal review; avatar last | After a week of real use |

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
- Voice cost per minute depends strongly on session length; limits are required before live mode.
- `archive/` holds copyrighted texts. Acceptable only for private personal use; remove them before a pilot or publication.
- `main` cannot be branch-protected on the current GitHub plan.

## Current state (2026-12-17, version 0.2.2)
Stages 0 and 1 are done. Stage 2 data is approved by a native speaker (as reported by the Owner); 86 entries lack a Russian explanation. Stage 4 works as turn-by-turn dialogue. Learners start only after the product is complete and fully tested (Owner decision).

## Automated backlog (no people needed)
Done in this order; each step ships through CI with its own tests.

| Version | Work | Verified by |
|---|---|---|
| 0.3.0 | Missing Russian explanations, topic lessons, spaced repetition (FSRS), progress per learner, data deletion | Unit, API and browser tests |
| 0.4.0 | Analysis after a conversation (strict schema, retry, deduplication), feedback in Russian, mistakes go into repetition, next scenario from earlier results | Unit and API tests with fake model answers |
| 0.5.0 | Reference dialogues with seeded errors; detection, false-correction and forbidden-form metrics; a regression blocks the deployment | Live evaluation in CI |
| 0.6.x | Installable app, offline shell, latency in the report, 10-minute session test, CI upkeep | Browser and unit tests |
| later | Streaming speech-to-speech, more modules and scenarios | Needs a model choice and a listening test |

Status 2026-12-17: 0.3.0 to 0.6.x are built. Open in this list: only "later".

## Next automated candidates
1. More scenarios up to the 10 modules of the specification, each with terms from the lexicon.
2. A larger reference set for the quality gate, including spoken recordings.
3. Streaming speech-to-speech prototype behind a flag (needs the Owner's model choice).

## Needs people (not scheduled yet)
Listening test for voices, pronunciation reference audio, pilot with learners, legal review, removal of third-party books from `archive/` before publication.
