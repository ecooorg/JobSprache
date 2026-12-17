# Changelog

All notable changes to **KI-JobSprache GR** (`ecooorg/jobsprache`) are documented in this file.

## [0.1.1] - 2026-12-17
### Added
- MVP app skeleton `app/` (Cloudflare Worker, `/api/health`, placeholder page, default `APP_MODE=mock`), CI job `app-mvp-checks`, `docs/SETUP_MVP.md`.
- Technical record: local `tsc` and `vitest` PASS (3 tests); CI_PENDING; Worker `jobsprache-mvp` deployed via Cloudflare connector (mock mode); public URL check from the sandbox is pending network allowance. Owner decisions recorded: Cloudflare yes, LiveKit and Swiss-only residency deferred (supersedes AGENTS §3.1/§3.3 for the personal MVP only), paid keys later.

## [Unreleased-plan] - 2026-12-17
### Added
- `docs/PLAN_MVP.md`: contradictions and risks review, first vertical slice (single-user MVP on Cloudflare Workers + OpenAI Realtime over WebRTC + Haiku memory) and an 8-step plan. Copy in `archive/docs/PLAN_MVP.md`.
- Technical record: documentation only, no code. LiveKit, pgvector, Wav2Vec2 and MediaPipe are deferred pending Owner approval of the plan.

## [0.1.0] - 2026-12-09
### Added
- Initial repository governance (`AGENTS.md`) tailored for tablet Navigator workflow and Swiss `revDSG` compliance.
- Project roadmap (`docs/ROADMAP.md`), session checkpoint (`docs/EXECUTION_STATE.md`), and bilingual technical specifications (`docs/ki_jobsprache_gr_de.md`, `docs/ki_jobsprache_gr_ru.md`).
- Automated offline CI workflow (`.github/workflows/ci.yml`) with static checks and `Zero-Biometrics` camera privacy guard.
