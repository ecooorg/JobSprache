# KI-JobSprache GR

A private learning app for technical German and Churerdeutsch in technical workplaces. It supports the Owner and ten learner profiles.

## What works today
- Ten workplace modules, each with a practice scenario and vocabulary lesson.
- Lessons (/study.html): topic-based cards, FSRS spaced repetition and progress per learner.
- Practice (/talk.html): turn-by-turn Gemini dialogue, Russian feedback and mistake-driven lessons.
- One shared Gemini key pool: every learner and the Owner use every configured key. No key is reserved or assigned to a learner; there are no per-learner API quotas or spending partitions, including for future paid keys.
- Ten learner access codes. Codes identify learning profiles only and are derived from APP_PASSPHRASE, not from a Gemini key.
- Installable PWA for phone and tablet.
- Diagnostics (/diag.html) with model/key success and failure counts, median/p95 latency and recent problems.
- Automated checks, deployment with rollback and a daily monitor.
- A 20-phrase voice benchmark and provider comparison in docs/VOICE_BENCHMARK.md.
- A feature-flagged Gemini Live WebSocket prototype with one-time hashed tickets and session resumption. It is disabled by default and not yet accepted for learner use.

## Still gated
- Native Churerdeutsch reference recordings and listening scores.
- Real-device Android/iOS microphone and reconnect acceptance.
- Swiss privacy/legal review and an explicit pilot sign-off.
- Validated pronunciation assessment. No pronunciation score is currently shown to learners.

See [the development plan](docs/PLAN.md), [the roadmap](docs/ROADMAP.md), [the execution state](docs/EXECUTION_STATE.md), [the full project audit](docs/AUDIT_REPORT.md) and [the streaming design](docs/STREAMING_DESIGN.md).

## Development
In app/: npm ci, npm run check, npm run test:e2e. A push to main deploys after all checks pass. One-time setup: [docs/SETUP_MVP.md](docs/SETUP_MVP.md).

## Data and provider policy
The app runs on Cloudflare Workers and D1. It uses the simulator when live secrets are not configured; live mode requires APP_PASSPHRASE and at least one configured Gemini key. All ten learner profiles and the Owner share the same pool, with no per-learner quota, budget partition or key isolation. Learning progress and corrections remain separated by learner.

The production D1 primary is in Western Europe (WEUR), with no jurisdiction constraint. The current deployment is not Swiss-hosted. Review [the privacy/legal checklist](docs/LEGAL_REVIEW_CHECKLIST.md) before making data-residency claims or starting a learner pilot.

The long-term concept is described in [German](docs/ki_jobsprache_gr_de.md) and [Russian](docs/ki_jobsprache_gr_ru.md).
