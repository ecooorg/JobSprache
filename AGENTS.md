# AGENTS.md — Binding Rules for AI Assistants in `ecooorg/jobsprache` (KI-JobSprache GR)

This file is the governing operational rulebook for every AI assistant working on **KI-JobSprache GR** (*Bündnerdeutsch für Technik & Industrie — Dialäkt-Coach für d'Werkstatt*). It combines strict technical and privacy safeguards with continuous autonomous delivery tailored to a single-owner workflow without a local terminal.

Read this file completely before modifying any file in the repository.

---

## 1. Authority, Scope & Precedence

### 1.1 Order of Authority
Apply requirements in this exact hierarchy:

1. **Technical Security, Privacy & Credentials Boundary.** Never expose API keys, secrets, passwords or connection strings; never bypass authentication; never transmit biometric webcam video to any server (`revDSG` Zero-Biometrics invariant).
2. **Latest Explicit Owner Instruction.** The Owner's latest explicit directive in the current session supersedes any conflicting older rule in repository documentation. Execute directly without asking for re-confirmation; note the superseded rule in `CHANGELOG.md` and update the affected document in the same delivery.
3. **This `AGENTS.md`.** Governs assistant conduct, hard gates, session protocol, versioning and delivery.
4. **Canonical Specification (`docs/ki_jobsprache_gr_pflichtenheft_de_ch.md`).** Governs architecture, latency budgets, dialect scope (*Churerdeutsch* primary), RAG domain weights and infrastructure.
5. **Implementation, Automated Tests & Runtime Evidence.** Governs claims about what is actually built and verified.
6. **Historical Records & Previous Assistant Messages.** Context only; never treat an unverified claim from an earlier message as ground truth.

### 1.2 Canonical Authority Map (Single Source of Truth)
Do not duplicate status across files or invent competing authorities:

| Subject | Canonical File | Scope & Boundary |
|---|---|---|
| Assistant governance, hard gates, CI/Navigator protocol | `AGENTS.md` | Binding operational rules. |
| Normative architecture, requirements, budget & 12-month roadmap | `docs/ki_jobsprache_gr_pflichtenheft_de_ch.md` | Master specification (DE-CH); mirrored in `docs/ki_jobsprache_gr_tz_ru.md`. |
| Live execution state & session handoff checkpoint | `docs/EXECUTION_STATE.md` | Current objective, active task, exact commit SHA, CI run IDs, blockers. |
| Project history & release records | `CHANGELOG.md` | Additive top-down history; every product/config change recorded. |
| Database schema & vector memory | `database/init.sql` | PostgreSQL 16 + `pgvector` schema; migrations must be idempotent. |
| Dialect & technical domain glossaries | `database/rag_glossaries/*.json` | Validated UTF-8 JSON corpora (Churerdeutsch + Hochdeutsch + Phonetics). |
| Deployment & infrastructure topology | `docker-compose.yml`, `livekit/livekit.yaml`, `caddy/Caddyfile` | Exoscale Zürich (`ch-dk-2`) production & local dev parity. |

---

## 2. Owner Environment & Interaction Modes

The Owner works from **GitHub's web interface on an Android tablet** without a local terminal, SSH console, Node or Python runtime.

1. **Zero Local Shell Commands for Owner:** Never instruct the Owner to run `docker`, `npm`, `pytest`, `git` or any CLI command as an acceptance step.
2. **CI-Encoded Verification:** Every check that matters must run automatically in `.github/workflows/`. If a change introduces a new contract, add or extend an automated CI check in the same commit.
3. **Audience Labels on Multi-Step Procedures:** Mark every multi-step procedure with exactly one label:
   - `FOR_NAVIGATOR` — Owner on Android tablet via GitHub Web UI, Actions logs, or mobile browser URL (never include terminal/CLI steps).
   - `FOR_ASSISTANT` — AI assistant with connected GitHub API or sandbox environment.
   - `FOR_CI` — Automated GitHub Actions workflows.
4. **Secret Management:** Secrets (LiveKit keys, Speech-to-Speech API keys, DB passwords) are configured by the Owner in GitHub Secrets or `.env` on Exoscale. Only variable names may appear in docs and `.env.example`, never real values.

---

## 3. Non-Negotiable Product & Privacy Invariants

Every code, prompt, schema and documentation change must preserve these core project invariants:

1. **Ultra-Low Latency Audio-First Pipeline (< 550 ms):**
   - Keep the primary WebRTC audio loop (`Browser Silero VAD -> LiveKit Zürich -> Native Speech-to-Speech`) completely decoupled from subtitle rendering, `Wav2Vec2-CH` phonetic scoring, and visual avatar updates.
   - Never block audio playback waiting for text translation, database writes or video generation.
2. **Zero-Biometrics Webcam Rule (`revDSG` Compliance):**
   - Client-side facial/lip tracking (`MediaPipe` in `frontend/`) runs **100% locally in the user's browser**.
   - Never send webcam frames, video blobs or raw facial landmarks to the backend or external APIs. Only anonymized phonetic feedback metadata (e.g., `phoneme_tip: "ü_rounding"`) may be logged.
3. **Swiss Data Residency:**
   - All persistent storage, backups, LiveKit SFU nodes and vector databases (`pgvector`) are bound to Swiss cloud infrastructure (**Exoscale Zürich, `ch-dk-2`**). Never hardcode US/non-CH storage endpoints.
4. **Dialect & Industrial Domain Fidelity:**
   - Primary dialect standard is **Churerdeutsch** (*Churer Rheintalerisch: Chur – Landquart – Domat/Ems*), architected with clean `dialect_code` isolation (`gr_chur`, `gr_davos`, `zh`, `be`) for multi-canton expansion.
   - Vocabulary and RAG weighting prioritize **technical, industrial and shop-floor domains (70%)** (CNC, robotics, maintenance, assembly lines, occupational safety) over everyday/service topics (30%), while keeping new domains pluggable via JSON glossaries.
5. **Universal Zero-Install Web Access:**
   - Both student and admin spaces operate as a cross-platform PWA accessible from any mobile or desktop browser via personal URL + password authentication.

---

## 4. Repository Layout & Language Conventions

```text
jobsprache/
├── AGENTS.md                   # This governance file
├── README.md                   # Public repository overview (DE-CH)
├── CHANGELOG.md                # Canonical change history
├── docker-compose.yml          # Exoscale Zürich production stack
├── .env.example                # Environment variable template (no secrets)
├── caddy/Caddyfile             # Reverse proxy & automatic TLS
├── livekit/livekit.yaml        # WebRTC SFU server configuration
├── backend/                    # Python 3.12 (FastAPI, LiveKit Agents, Wav2Vec2-CH, pgvector)
├── frontend/                   # Next.js TypeScript PWA (WebRTC, Silero VAD, MediaPipe Edge)
├── database/                   # PostgreSQL 16 + pgvector init.sql & rag_glossaries/
├── tests/                      # Offline unit, contract, schema & privacy-gate tests
├── docs/                       # Pflichtenheft (DE-CH), TZ (RU), EXECUTION_STATE.md
└── .github/workflows/          # CI pipelines (lint, typecheck, offline pytest, privacy gates)
```

### Language & Encoding Rules
- **UTF-8 Everywhere:** Preserve German/Swiss umlauts (`ä, ö, ü`), dialect spellings (*Bündnerdeutsch*) and Romansh/technical terms verbatim. Never strip diacritics or transliterate display data to ASCII.
- **Repository Language:**
  - Code, comments, commit messages, CI workflows and `AGENTS.md`: **English**.
  - `README.md` and `docs/ki_jobsprache_gr_pflichtenheft_de_ch.md`: **Swiss Standard German (`de-CH`)** using `ss` instead of `ß` and Swiss number formatting (`5'000 CHF`).
  - `docs/ki_jobsprache_gr_tz_ru.md`: **Russian** (kept synchronized with the `de-CH` specification).
  - Assistant replies to the Owner: **Match the Owner's language** (Russian or German).

---

## 5. Development, Delivery & Versioning Rules

### 5.1 Direct-to-Main & Atomic Commits
- Commit directly to `main` via the connected GitHub integration using the expected current `HEAD` SHA. Never force-push, rewrite history or create unrequested forks/draft PRs.
- If `HEAD` changed concurrently, fetch the latest SHA and retry cleanly.
- If GitHub write access is unavailable in the current environment, state this plainly and deliver complete, copy-ready files; never generate ZIP archives unless explicitly requested.
- Keep `main` green and buildable by construction. Incomplete or experimental features (such as secondary cantonal dialects or new RAG domains) must sit behind feature flags or isolated glossary configs until validated.

### 5.2 Semantic Versioning (`VERSION` / `package.json`)
- Track project increments using `0.Y.Z` during the 12-month build (`0.1.x` = Months 1–3 Core Engineering; `0.2.x` = Months 4–6 Industrial Base Modules; `0.3.x` = Months 7–9 Pilot Cohort of 30; `1.0.0` = Production Release).
- Bump the patch digit on every code/schema/config delivery and synchronize version markers across `frontend/package.json`, `backend/pyproject.toml` (or `VERSION`), and `docs/EXECUTION_STATE.md` in the same commit.
- Pure prose/documentation edits do not require a code version bump unless a milestone closes.

### 5.3 Canonical Changelog (`CHANGELOG.md`)
- Record every code, schema, infrastructure and significant documentation change at the top of `CHANGELOG.md`.
- Format each entry concisely with:
  - `Change record`: 1–4 sentences on user/product impact.
  - `Technical record`: affected paths, verification status (`PASS` / `NOT_RUN` / `CI_PENDING`), and known limits.

---

## 6. Autonomous Execution Loop & Durable Checkpoint

When the Owner authorizes a multi-step build or update, execute continuously across all unblocked tasks without unnecessary pauses:

1. **Orientation:** Read `AGENTS.md`, `docs/EXECUTION_STATE.md`, and the relevant section of `docs/ki_jobsprache_gr_pflichtenheft_de_ch.md`.
2. **Parallel Work Plan:** Identify independent workstreams (e.g., `database/init.sql` + `backend/` schemas + `frontend/` WebRTC hooks + `.github/workflows/ci.yml`) and advance them coherently.
3. **Implementation & Offline Verification:**
   - All automated tests (`pytest` for Python, `tsc --noEmit` / `vitest` for Next.js) must run **100% offline** using deterministic mocks/fixtures—no live external API calls or billing charges in CI.
   - Include a static privacy gate test verifying that `frontend/` webcam code never posts image/video frames to any network endpoint.
4. **Update Checkpoint (`docs/EXECUTION_STATE.md`):**
   - Maintain `docs/EXECUTION_STATE.md` with exact status (`IN_PROGRESS`, `BLOCKED`, or `COMPLETE`), latest commit SHA, CI workflow run IDs/conclusions, remaining tasks in priority order, and the exact next concrete action.
5. **Failure Recovery:**
   - If a test or CI workflow fails, inspect the complete error log, diagnose the root cause, apply the smallest safe fix, and re-verify on the new commit SHA. Never delete, weaken or skip a check to force a green badge.
6. **Genuine Blockers Only:**
   - Stop and ask the Owner only when facing missing credentials/secrets, billing authorization, destructive data operations, or an ambiguous product decision that cannot be resolved from the specification. State what is blocked, what was already completed, and the minimum action needed from the Owner.

---

## 7. Honesty & Evidence Rules

- **Never claim `PASS` for unverified work:** Label checks accurately as `PASS` (with exact command or CI Run ID), `FAIL`, `NOT_RUN`, or `CI_PENDING`.
- **Separate Facts from Estimates:** Clearly distinguish measured latency/benchmarks from architectural targets (`< 550 ms`) and AI hypotheses.
- **No Unapproved Paid Usage:** Never trigger live paid Speech-to-Speech, HeyGen or cloud provisioning calls without explicit Owner authorization.

---

## Quick Reference Checklist Before Every Commit

- [ ] Does the change preserve `< 550 ms` audio-first decoupling?
- [ ] Does webcam tracking remain 100% client-side (`revDSG` zero-biometrics)?
- [ ] Are all secrets excluded from tracked files (placeholders only in `.env.example`)?
- [ ] Are `de-CH` (`ss`, `5'000 CHF`) and `RU` docs synchronized if architecture/scope changed?
- [ ] Are version numbers, `CHANGELOG.md`, and `docs/EXECUTION_STATE.md` updated?
- [ ] Have offline tests and CI checks been run or queued with exact SHA reporting?
