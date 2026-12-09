# ROADMAP — KI-JobSprache GR

**Project:** KI-JobSprache GR (*Bündnerdeutsch für Technik & Industrie*)  
**Location:** Chur, Kanton Graubünden, Switzerland  
**Current Version:** `0.1.0`  
**Current Phase:** Phase 1 — Core Engineering & Infrastructure  

---

## Status at a Glance

| Phase | Timeline | Focus | Status |
|---|---|---|---|
| **Phase 0: Inception & Architecture** | Pre-Launch | Pflichtenheft (DE-CH / RU), Architecture, Budget, `AGENTS.md` | **done** |
| **Phase 1: Core Engineering** | Months 1–3 | Exoscale Zürich setup, LiveKit WebRTC (`< 550 ms`), `Wav2Vec2-CH`, `pgvector`, PWA | **in progress** |
| **Phase 2: Industrial Base Modules** | Months 4–6 | Digitalization of 4 core technical glossaries (*Maschinenbau, CNC, Instandhaltung, Arbeitssicherheit*) | **not started** |
| **Phase 3: Extended Domains & Pilot** | Months 7–9 | 6 additional domains + Pilot cohort (30 students in Chur / Landquart / Domat-Ems) | **not started** |
| **Phase 4: Calibration & Scaling** | Months 10–12 | Acoustic fine-tuning, Bündner Talschaften & neighboring cantons readiness | **not started** |

---

## Phase 1 Checklist (Months 1–3)

- [x] `P1-01`: Define repository governance (`AGENTS.md`), roadmap, and bilingual specifications (`de-CH` & `ru`).
- [x] `P1-02`: Configure offline CI pipeline (`.github/workflows/ci.yml`) including `Zero-Biometrics` privacy gate.
- [ ] `P1-03`: Scaffold `docker-compose.yml`, `Caddyfile`, and `livekit/livekit.yaml` for Exoscale Zürich (`ch-dk-2`).
- [ ] `P1-04`: Initialize PostgreSQL 16 + `pgvector` schema (`database/init.sql`) for 30 isolated student namespaces.
- [ ] `P1-05`: Implement FastAPI auth (magic link + personal password) and student/admin endpoints (`backend/app/main.py`).
- [ ] `P1-06`: Implement real-time WebRTC voice worker (`backend/app/agent_worker.py`) targeting `< 550 ms` latency.
- [ ] `P1-07`: Implement acoustic phoneme scorer (`backend/app/phonetics.py`) using `Wav2Vec2-CH` mock/interface.
- [ ] `P1-08`: Build Next.js PWA (`frontend/`) with client-side `Silero VAD`, 2.5D/3D avatar, and local `MediaPipe` tracker.
