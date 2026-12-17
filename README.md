# KI-JobSprache GR

A private learning app for technical German and the Churerdeutsch of technical workplaces. Single-user MVP in development.

## What works today
- A web page with a server health check and a microphone test.
- Ten modules from the specification, each with a practice scenario and a vocabulary lesson.
- Lessons (`/study.html`): words and phrases by topic with spaced repetition (FSRS) and progress per learner.
- Feedback after a live conversation in Russian; mistakes join the lessons.
- Installable on a phone or tablet.
- Practice (`/talk.html`): turn-by-turn dialogue on Gemini behind a passphrase; without the secrets, a simulator with scripted replies.
- A diagnostic report (`/diag.html`) with client errors and timings.
- Language data in `app/data/` with source and reliability labels (not yet used by the app, not yet reviewed by a native speaker).
- A review page for a native speaker: `app/review/review.html` (download and open in a browser).
- Automatic checks, deployment with rollback and a daily monitor.

Real-time speech-to-speech and pronunciation scoring are **not built yet**. No learners besides the Owner use the app yet. See [the plan](docs/PLAN.md) and [current state](docs/EXECUTION_STATE.md).

## Development
In `app/`: `npm ci`, `npm run check`, `npm run test:e2e`. A push to `main` deploys after all checks pass. One-time setup: [docs/SETUP_MVP.md](docs/SETUP_MVP.md).

## Data
The app runs on Cloudflare in mock mode: no paid AI calls, no accounts. The diagnostic log stores event type, message, timing and app version, without IP addresses. Swiss-only data residency and a legal review are open items before anyone else uses the app.

The long-term concept is described in [German](docs/ki_jobsprache_gr_de.md) and [Russian](docs/ki_jobsprache_gr_ru.md).
