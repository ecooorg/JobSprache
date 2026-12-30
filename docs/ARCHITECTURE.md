# Architecture

How the application works now. The code is the final authority; change this document together with the behaviour it describes.

## Parts

| Part | Where | Role |
|---|---|---|
| Web app | `app/web/` (React, TypeScript, Vite) | Screens, microphone, end-of-speech detection, speech synthesis, conversation state |
| Worker | `app/src/`, Cloudflare `jobsprache-mvp` | API, sign-in, Gemini calls, learning logic; serves the web app |
| Database | D1 `jobsprache-db` (WEUR), `app/migrations/` | Learners, progress, diagnostics, shared counters |
| Model | Google Gemini API | Coach replies (from text or one recorded sentence), feedback, translation |
| Pages copy | GitHub Pages | Same web app; calls the Worker from `https://ecooorg.github.io` |
| Backup | `ecooorg/JobSprache-data` (private) | Database export and workflow logs |

**Modes.** *Live* needs at least one Gemini key and an Owner passphrase of 10 or more characters. Otherwise the app runs as a *simulator*: scripted replies in the browser, one local learner, nothing sent to Gemini.

## API

The password travels in the `x-passphrase` header, percent-encoded. From the Pages origin only the listed routes are allowed; there are no cookies.

| Route | Who | Does |
|---|---|---|
| `GET /api/health` | anyone | Version, commit, mode, database state, feature flags |
| `GET /api/scenarios` | anyone | The ten scenarios |
| `GET /api/me` | signed in | Name and role |
| `POST /api/turn` | signed in | `{check: true}` or one turn (text or WAV) |
| `POST /api/analyze` | signed in | Feedback for one conversation |
| `POST /api/translate` | signed in | One reply in English |
| `GET /api/lesson`, `POST /api/review` | signed in | Cards and their rating |
| `GET /api/progress`, `POST /api/forget` | signed in | Own progress; delete own learning data |
| `GET /api/dictionary` | signed in | Taught words |
| `GET`, `POST /api/learners` | Owner | List, detail, add, new password, block, unblock |
| `POST /api/log` | anyone | Client errors and timings |
| `GET /api/diag` | diagnostics key or passphrase (live) | 24-hour report |
| `POST /api/live-ticket`, `GET /api/live` | flag only | Streaming voice, see `docs/STREAMING_DESIGN.md` in the data repository |

## Data

| Tables | Content | In backup |
|---|---|---|
| `learners` | Name, active, creation date; ids start above 100 | yes |
| `learner_passwords` | One password hash per learner | no |
| `cards`, `reviews` | FSRS card per learner and item; one row per rating | yes |
| `sessions`, `mistakes` | One stored feedback per conversation; own mistakes | yes |
| `events` | Diagnostics without address or learner id | yes |
| `key_rotation`, `key_cooldowns` | Shared pool cursor and cooled slots | yes |
| `auth_attempts` | Keyed hash of the address and a counter per minute | no |
| `analysis_claims`, `live_tickets` | Short-lived tokens | no |
| `usage` | Unused, kept because migrations are additive | yes |

The Owner is learner 0. Words come from two places:

- **Swiss Standard German:** `app/data/lexicon.json`, built by the importer (`npm run data:build`) from the private textbook and `scenarios.json`, with English meanings from `glosses-en.json`. Both files hold textbook content, so they are kept in `ecooorg/JobSprache-data` (`lexicon/`) and copied in like the lessons. A record is taught only with an English meaning.
- **Chur German:** `app/data/lessons.json`, 40 lessons (1430 words, 158 phrases). The file is not in this repository: it is built in `ecooorg/JobSprache-data` from the checked dictionary (`python3 lessons/source/build.py`), and CI copies it in before the tests and before the deployment. It is part of the Worker, so the words are served only to signed-in users. After a change in the data repository run the CI workflow here by hand to deploy it.

`forbidden.json` lists forms that no lesson and no coach reply may contain. `npm run data:check` also writes `app/review/review.html` (not tracked), the page on which a native speaker checks the lesson words; a copy is in the data repository. The browser voice reads the German text, not the dialect.

## Interfaces on trial

One app, three interfaces: `app/web/src/ui.ts` holds what differs, `styles.css` the colours and layout (`data-ui` on the document). Screens, API and learning data are shared, so switching loses nothing. The choice is kept on the device.

| | A Guide | B Tiles | C Focus |
|---|---|---|---|
| Look | Dark | Light, coloured tiles | Warm, larger text |
| Destinations | 4 | 4 | 3; the lessons are on the start page |
| Tablet | Rail at the side | Sidebar | Tabs at the top |
| Practice of a word | English → recall, four ratings | English → choose from four | Chur German → understand; two buttons or a swipe, the German answer is read aloud |

"Continue" repeats what is due (`topic=due`), then opens the first unfinished lesson. A session runs without navigation, in parts of 8 cards (a rest of one or two joins the part before): new words to look at, recall, result. In B a right choice counts as Good and a wrong one as Again; in C the buttons count as Good and Again. Wrong choices come from words with another meaning, first from the same topic.

## Sign-in

Learner passwords are generated (12 characters without look-alikes, `xxxx-xxxx-xxxx`), shown once and stored as SHA-256 hashes. The browser keeps the password in `sessionStorage` for the tab. Settings (read aloud, hands-free, translation) stay in `localStorage`.

## Conversation

Browser states: `idle`, `connecting`, `listening`, `thinking`, `reconnecting`, `ended`, `error` (`app/web/src/lib/session.ts`).

1. Start checks the password; the opening line is fixed and costs no model call.
2. A turn sends the scenario, the last 12 lines and the text or one WAV sentence.
3. The server builds the coach instruction, asks the model and returns `heard` and `reply`. Replies with forbidden dialect forms or over 1,000 characters are rejected; `ß` becomes `ss`.
4. The reply is shown and read aloud; the English translation is fetched afterwards and never delays the voice.
5. A failed request is retried once after reconnecting. A lost turn leaves the conversation open; three in a row, or a refused password or missing setup, end it. It also ends after ten minutes.
6. After the end the browser asks for feedback; a failed request can be retried.

**Microphone.** Speech is detected in the browser (level 0.04; 0.7 s of silence ends a sentence; shorter than 0.25 s is noise; at most 20 s). In live mode the sentence is sent as 16 kHz mono WAV. Listening pauses while the reply is spoken. A lost microphone is reported.

## Models and keys

- Only `gemini-3.1-flash-lite`, then `gemini-3.5-flash-lite`, then the first again (`MODEL_CASCADE_STRONG`, `test/models.test.ts`).
- One attempt waits at most 8 s. For replies and translation the next model also starts after 2.5 s of silence (feedback: 5 s); the first good answer wins.
- One shared pool of up to ten keys (`GEMINI_API_KEY`, `_1` to `_9`), logged as `key_0` to `key_9`. A cursor in D1 moves on every request.
- A rate-limited key rests 60 s, a refused key 15 min, for everybody.
- Refused or limited keys are all tried; other failures use at most two keys. The turn gives up after 16 s, feedback after 45 s.

## Feedback and learning

- The model proposes corrections; only those that quote the learner word for word and change something are kept, then a second model call examines them. At most 8. The used and missing scenario terms are decided by code: a term counts in its listed forms (`app/data/term-forms.json`), a separable verb also split over one clause.
- One result per conversation id; a claim (5 min) stops a second simultaneous analysis. History: up to 60 lines of 1,000 characters.
- Each mistake becomes a card that is due at once. Its question is what the learner said; the correction and the explanation appear only with the answer, in every interface, and it is self-rated (no choice of four).
- FSRS without fuzz: due cards first, then new ones. A chosen topic is offered in full; `due` is repetition only; "All topics" adds new cards until 10 were first rated that day (UTC, chosen lessons count too), taking Chur and Swiss Standard items in turn, and offers at most 30 cards. A repeated review id counts once. "Learned" means the card reached the FSRS review state.
- The next scenario is an unpractised one, then the one with the smallest share of terms used and the oldest result.

## Limits and timeouts

| Limit | Value |
|---|---|
| Browser wait for a reply / for feedback | 20 s / 60 s |
| Requests per address with a password header | 1,200 a minute |
| Wrong passwords per address | 60 a minute |
| Public log per address | 300 a minute, 4 KB each |
| Stored events per day | 20,000 server, 5,000 client |
| Turn body / analysis body | 2 MB / 150 KB |

## Offline and security headers

The service worker answers from the network first, keeps at most 40 files for offline use and never caches `/api/`. The app retries the health check every 5 s when the server is unreachable. The Worker sends a strict Content-Security-Policy and allows only the microphone (`app/public/_headers`); the Pages build carries the policy in the page.

## Automation

| Workflow | When | Does |
|---|---|---|
| `ci.yml` | push, pull request | Gates (required documents, Core block, no camera, secrets) → lint, types, data check, tests, browser tests → quality gate → migrations, deploy, secrets, smoke check or rollback → Pages |
| `security-extra.yml` | push | Provider key scan, monitor script test |
| `data-backup.yml` | 01:23 UTC | Database export with manifest and restore check; workflow logs |
| `monitor.yml` | 05:17 UTC and daily dispatch | Smoke check and backup age; opens or closes an issue |

The dispatch comes from the Cloudflare worker `ecooorg-scheduler`; its source is in `ecooorg/Aether_Lab` under `ops/ecooorg-scheduler/`. Without it GitHub's schedule still runs.

## Checks

Vitest unit tests (including key and model fallback, session failures, ten learners at once), Playwright on desktop, Android and iOS-sized Chromium (including WCAG rules and a 350 KB limit for scripts and styles), and the live quality gate on 100 reference sentences (at least 80% of seeded errors found, at most 5% false corrections, at most 20% unanswered; run when the judged files change). After deployment one request per key and model and one typed and spoken turn run as a warning-only check.
