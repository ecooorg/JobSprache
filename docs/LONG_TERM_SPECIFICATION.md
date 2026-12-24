# Technical Proposal and Requirements Specification (version 5.1)

> **Status note (2026-12-17):** This document describes a long-term target vision and an earlier funding and architecture plan. It is not the current implementation or operating state. Camera and MediaPipe features, LiveKit, Exoscale/Zurich, exclusively Swiss data hosting, PostgreSQL/pgvector and Wav2Vec2 are not implemented in the current MVP or are explicitly deferred. The production application runs on Cloudflare Workers and D1; later Owner decisions also differ from this text (about ten learners in the pilot instead of 30, generated passwords only, English interface, Gemini `flash-lite` models only; 2026-12-24). The current D1 primary region is WEUR (Western Europe), which is not a confirmed Swiss data residency. The application is audio-only; pronunciation scoring is disabled. For the actual state, AGENTS.md, NEXT.md and docs/ARCHITECTURE.md apply. This document is kept as the long-term vision and must not be used as evidence of existing functions, hosting locations or legal compliance.
>
> This English text replaces the former German original (`ki_jobsprache_gr_de.md`) and its Russian mirror (`ki_jobsprache_gr_ru.md`) (Core C6: documentation is English). German and dialect terms are kept as they are.

## Project: "KI-JobSprache GR" — interactive AI language coach for Bündnerdeutsch focused on technology, industry and trades

**Document version:** 5.1 (final project version)
**Date:** December 2026
**Project location and pilot region:** Chur, Canton of Graubünden, Switzerland
**Target group:** pilot group of 30 participants (scalable for B2B company customers)
**Legal framework and data protection:** Switzerland (full conformity with the revised Data Protection Act **revDSG**, data hosting exclusively in Zurich).

---

## 1. Project overview and positioning

**KI-JobSprache GR** (*"Bündnerdeutsch für Technik & Industrie" / "Dialäkt-Coach für d'Werkstatt"*) is a low-latency, voice-controlled AI tutor for the accelerated linguistic and professional integration of skilled workers in the industrial and trade companies of the Canton of Graubünden (economic area Chur – Landquart – Domat/Ems).

Unlike classic language courses, which are limited to Standard German (*Hochdeutsch*) and everyday situations, the system trains the **spoken dialect of the Bündner Rheintal (Churerdeutsch)** with a focus on occupational safety, machine operation, maintenance and team communication in production.

### Core functions and unique selling points
1. **Real-time voice dialogue without operating hurdles (audio first, latency < 550 ms):** continuous conversation in hands-free mode without pressing send buttons. The AI coach listens actively, corrects errors immediately, explains dialect features and repeats sentences on request at an adapted speaking rate.
2. **Decoupled data channels:** the audio channel works with the highest priority and minimal latency. Live subtitles, Standard German translations and visual elements run asynchronously in the background without slowing the flow of speech.
3. **Acoustic pronunciation analysis:** the system evaluates not only the semantic content but also the actual phonetics of the learners, to reduce accents and to consolidate the specific sound formation and melody of Bündnerdeutsch.
4. **Optional avatar and local facial-expression tracking:** in standard mode a resource-saving 2.5D/3D avatar runs directly in the browser without server latency. On demand, high-resolution reference videos of native speakers' lip articulation can be shown. An optional camera analysis of mouth movement runs **100 % locally in the browser of the end device** (no transmission of biometric data).
5. **Individual long-term memory and adaptive learning plan:** isolated learner profiles for all 30 participants store vocabulary, recurring errors and individual schedules for short micro-learning units.
6. **Technical-industrial focus (80 % core content):** tailored vocabulary for CNC specialists, polymechanics, automation technicians, electricians, designers, maintenance staff and employees in robotics and logistics (extensible with everyday and administration modules).

---

## 2. System architecture for minimal latency (low-latency voice pipeline)

To avoid delays of 3 to 5 seconds as they occur in multi-stage cascades (*STT -> text LLM -> TTS -> video rendering*), **KI-JobSprache GR** uses a **direct speech-to-speech architecture (native speech-to-speech)** with separate data streams.

### 2.1. Primary real-time channel (real-time audio, latency 450–650 ms)
* **WebRTC media server:** **LiveKit Server** (hosted on a dedicated server in Zurich). Guarantees bidirectional UDP audio transmission including noise suppression for loud environments.
* **Client-side speech detection (client-side VAD):** **Silero VAD (WebAssembly in the browser)**. Detects the start and end of speech directly on the user's device, filters out pauses and reduces API costs by up to 65 %.
* **Direct speech model (native speech-to-speech API):** **OpenAI Realtime API (`gpt-realtime` / `gpt-audio`)** with European/Swiss routing and a strict **zero-data-retention agreement (ZDR)**.
  * *Technical advantage:* the model processes the audio stream directly and generates the spoken answer immediately, without the detour through text. Intonation, speaking rate and hesitation of the learners therefore stay audible to the AI.
  * *Dialect control:* system prompts and stored audio references (*few-shot audio prompting*) calibrate the speech output precisely to *Churerdeutsch*.

### 2.2. Secondary asynchronous channel (text, phonetics, learner profile)
Runs in parallel over WebSocket without delaying the speech output:
* **Acoustic pronunciation scoring (GOP – Goodness of Pronunciation):** a **Wav2Vec2-XLSR-53 instance** run locally on the server in Zurich (fine-tuned on the Swiss dialect corpus *SDS-200*). It compares the learner's spectrogram with reference recordings from Graubünden and marks problematic sounds (for example the diphthongs *ie, ue, üe* or velar *ch*).
* **Live transcript and Standard German help:** in parallel to the speech output, the dialect text and its Standard German equivalent are shown in the browser.
* **Long-term memory (Student Memory Engine):** after each conversation segment, a background agent (**Claude Haiku 4.5 / 5.5**) updates the vector database **PostgreSQL + pgvector** (location Zurich), records learned technical terms and sources of error and adapts the next lesson.

### 2.3. Visual channel (avatar and articulation aid)
* **Lightweight browser avatar (0 ms latency):** a vector- or WebGL-based avatar runs directly in the client browser and synchronizes the lip movement with the phonemes of the incoming audio stream.
* **Articulation reference videos (HD on demand):** for difficult technical terms, the learner can retrieve a short HD close-up of a native speaker's mouth articulation from the local database by click or voice command (*"Zeig mir das"*).
* **Facial-expression tracking of the learners (100 % edge privacy):** with an active webcam, **MediaPipe Face Landmarker** runs exclusively in the memory of the user's browser. No video data is sent to the server; only anonymized numeric parameters (for example lip rounding) are used for local feedback.

---

## 3. Subject modules and dialect standard

### 3.1. Dialect base in the first project year
* **Lead dialect:** **Churerdeutsch** (Bündner Rheintal: Chur, Landquart, Domat/Ems, Bad Ragaz) — the industrial centre of the Canton of Graubünden.
* **Scalability:** the modular database structure allows later addition of further idioms such as *Walserdeutsch* (Davos, Prättigau) or neighbouring dialects (*St. Galler Deutsch, Zürichdeutsch*).

### 3.2. Sector-specific learning modules (10 focus areas)
80 % of the content focuses on technical and industrial fields of work:
1. **CNC manufacturing and machining:** machine operation, tolerances, technical drawings, tools, measuring equipment.
2. **Maintenance and repair:** fault diagnosis, replacement of assemblies, hydraulics, pneumatics, maintenance plans.
3. **Automation, conveyor technology and robotics:** conveyor-line processes, sensors, control restart, cooperation with industrial robots.
4. **Electrical engineering and assembly:** reading circuit diagrams, control-cabinet building, voltage testing, cable marking.
5. **Design and CAD:** discussion of 3D models, parts lists, fits and change notices.
6. **Occupational safety and SUVA rules:** emergency-stop procedures, personal protective equipment (PPE), hazardous substances, accident prevention.
7. **Operational logistics and quality assurance (QA):** goods receipt, forklift operation, scrap assessment, goods issue.
8. **Construction and building services:** heating, ventilation, sanitary (HLKS), on-site installation jobs.
9. **Everyday work in the company:** communication with the shift supervisor, shift handover, holiday and absence notices.
10. **Authorities and everyday life (basic module):** basic conversations at the municipality, the bank, the doctor or when shopping (optional).

---

## 4. User interface, access and data protection (revDSG)

* **Platform-independent web application (PWA):** runs in every modern browser (Chrome, Safari, Firefox, Edge) on **iOS, Android, Windows, macOS and Linux** without app-store installation.
* **Simple access:** participants and administrators receive a personal link and an individual password/PIN (including a 2FA or magic-link option) and go directly to their protected learning area.
* **Learner cockpit:**
  * Direct-start button for the continuous voice dialogue with live subtitles and pronunciation feedback.
  * Choice of occupational field and concrete practice scenarios (for example *"Schichtübergabe an der Verpackungslinie"*).
  * Personal learning planner (weekdays, reminders by e-mail/Telegram, session length 10–30 minutes).
  * Individual technical dictionary with audio and video references.
* **Administration area:** management of the 30 participants, assignment of subject modules, anonymized progress statistics at group level and upload of new glossaries and media files.
* **Conformity with the Swiss Data Protection Act (revDSG):**
  * All databases, logs and media files are located **exclusively in a Swiss data centre in Zurich (Exoscale CH-DK-2)**.
  * Processing through external speech APIs is based on a **zero-data-retention contract (ZDR)** without storage or training use of the audio data.
  * Biometric facial features never leave the users' end device (edge AI).

---

## 5. Repository architecture and infrastructure (Exoscale Zurich)

To ensure a total latency below 550 ms, the backend, the WebRTC media server (LiveKit) and the database are operated together in the Swiss cloud zone **Exoscale Zurich (`ch-dk-2`)**.

### 5.1. Structure of the monorepository (`ki-jobsprache-gr/`)

```text
ki-jobsprache-gr/
├── docker-compose.yml               # orchestration of all services in Zurich
├── .env.example                     # template for API keys and DB access
├── caddy/
│   └── Caddyfile                    # reverse proxy + automatic SSL (Let's Encrypt)
├── livekit/
│   └── livekit.yaml                 # WebRTC server configuration (ports, TURN, codecs)
├── database/
│   └── init.sql                     # initialization of PostgreSQL 16 + pgvector + tables
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt             # fastapi, livekit-agents, torch, transformers, asyncpg
│   └── app/
│       ├── main.py                  # REST API + WebSocket gateway for subtitles and status
│       ├── config.py                # environment variables and ZDR parameters
│       ├── agent_worker.py          # LiveKit AI worker (bridge WebRTC <-> speech API)
│       ├── phonetic_analyzer.py     # asynchronous pronunciation analysis (Wav2Vec2-CH)
│       ├── memory_manager.py        # pgvector management (error profile and vocabulary)
│       ├── scheduler.py             # individual learning planner and notifications
│       └── prompts/
│           ├── churerdeutsch_core.txt # core rules for phonetic correction
│           └── domains/             # technical glossaries (cnc.json, robotik.json, suva.json...)
├── frontend/
│   ├── Dockerfile
│   ├── package.json                 # Next.js 15, LiveKit client SDK, MediaPipe, Tailwind
│   └── src/
│       ├── app/                     # login (magic link / password), cockpit, admin panel
│       ├── components/
│       │   ├── VoiceRoom.tsx        # main view for hands-free voice dialogues
│       │   ├── ClientVAD.tsx        # local speech detection Silero VAD (WebAssembly)
│       │   ├── InteractiveAvatar.tsx # browser avatar with phoneme lip sync
│       │   ├── ArticulationModal.tsx # player for HD reference videos of native speakers
│       │   └── FaceTrackerEdge.tsx  # local facial-expression tracking via MediaPipe (edge)
│       └── lib/
│           └── api.ts               # interface to FastAPI and WebSocket
└── media_storage/                   # local storage for reference audio/video (S3 mount)
```

### 5.2. Configuration `docker-compose.yml` (server Exoscale Zurich)

```yaml
version: "3.9"

services:
  # 1. Reverse proxy with automatic HTTPS
  caddy:
    image: caddy:2.8-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./caddy/Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
      - caddy_config:/config
    networks:
      - tutor_net

  # 2. Database PostgreSQL 16 + vector store pgvector
  postgres:
    image: pgvector/pgvector:pg16
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ki_jobsprache_gr
    volumes:
      - pg_data:/var/lib/postgresql/data
      - ./database/init.sql:/docker-entrypoint-initdb.d/init.sql
    networks:
      - tutor_net

  # 3. Session cache and task queue
  redis:
    image: redis:7.2-alpine
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD}
    networks:
      - tutor_net

  # 4. WebRTC media server LiveKit (minimal audio latency)
  livekit:
    image: livekit/livekit-server:latest
    restart: unless-stopped
    command: --config /etc/livekit.yaml
    ports:
      - "7880:7880"       # WebSocket signalling
      - "7881:7881"       # WebRTC TCP fallback
      - "50000-50100:50000-50100/udp" # direct UDP media streams for 30+ users
    volumes:
      - ./livekit/livekit.yaml:/etc/livekit.yaml
    depends_on:
      - redis
    networks:
      - tutor_net

  # 5. Main backend API (FastAPI)
  backend_api:
    build: ./backend
    restart: unless-stopped
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000
    env_file: .env
    volumes:
      - ./media_storage:/app/media_storage
    depends_on:
      - postgres
      - redis
    networks:
      - tutor_net

  # 6. AI voice worker (LiveKit Agents + phonetic analysis)
  ai_voice_worker:
    build: ./backend
    restart: unless-stopped
    command: python -m app.agent_worker start
    env_file: .env
    deploy:
      resources:
        limits:
          memory: 6G      # memory reservation for Wav2Vec2-CH
    depends_on:
      - livekit
      - postgres
      - redis
    networks:
      - tutor_net

  # 7. Web frontend (Next.js PWA)
  frontend:
    build: ./frontend
    restart: unless-stopped
    env_file: .env
    depends_on:
      - backend_api
    networks:
      - tutor_net

volumes:
  caddy_data:
  caddy_config:
  pg_data:

networks:
  tutor_net:
    driver: bridge
```

### 5.3. Basic configuration `livekit/livekit.yaml`

```yaml
port: 7880
rtc:
  tcp_port: 7881
  port_range_start: 50000
  port_range_end: 50100
  use_external_ip: true
redis:
  address: redis:6379
  password: ${REDIS_PASSWORD}
keys:
  ${LIVEKIT_API_KEY}: ${LIVEKIT_API_SECRET}
room:
  auto_create: false
  empty_timeout: 300      # automatic closing after 5 minutes of inactivity
  max_participants: 2     # private room: 1 learner + 1 AI coach
logging:
  level: warn
```

---

## 6. Implementation plan / roadmap (12 months, 1 project lead/developer in Chur)

The technical implementation is done by **one specialist** using modern AI development assistants (Cursor / Claude Code). For recording the dialect audio and video references, local native speakers from the Chur / Landquart / Domat-Ems area (for example retired workshop foremen, students of the *FH Graubünden*) are involved.

### Phase I: software core and infrastructure (months 1–3)
* **Month 1 (infrastructure and real-time voice module):**
  * Provisioning of the server in Zurich (Exoscale), setting up LiveKit (WebRTC) and connecting the speech-to-speech API under ZDR conditions.
  * Implementation of client-side Silero VAD to reach a response latency below 600 ms.
  * Development of the pedagogical system prompt for *Churerdeutsch* (error correction, explanation, repetition).
* **Month 2 (phonetics, long-term memory and visual layer):**
  * Integration of the acoustic pronunciation module `Wav2Vec2-CH`.
  * Building the database (`PostgreSQL + pgvector`) for individual error profiles, vocabulary and learning plans of 30 participants.
  * Integration of the browser avatar and the local facial-expression tracking (MediaPipe edge).
* **Month 3 (web interface, admin panel and alpha test):**
  * Development of the responsive web cockpit (desktop and smartphone) with link/password access.
  * Building the administration area for managing glossaries and participants.
  * Technical load and latency tests.

### Phase II: digitization of the technical databases and pilot operation (months 4–12)
* **Months 4–6 (first digitization wave — 4 basic technical modules):**
  * Recording audio and articulation references with native speakers (*Churerdeutsch*) for: *occupational safety (SUVA)*, *CNC manufacturing*, *maintenance and repair* and *everyday work in the company*.
  * Fine calibration of sector-specific technical terms and abbreviations.
  * Start of the first control group (10–15 participants in Chur) and evaluation of the feedback.
* **Months 7–9 (second digitization wave — 4 specialized industrial modules):**
  * Building the technical databases for: *automation and robotics*, *electrical engineering and assembly*, *design (CAD)* and *operational logistics and QA*.
  * Extension to the full group size of 30 participants and optimization of the adaptive repetition algorithms.
* **Months 10–12 (final modules, stress test and B2B preparation):**
  * Digitization of the modules *construction and building services* and *authorities and everyday life*.
  * Complete training cycle of the 30-person pilot group with measurement of learning progress (listening comprehension and pronunciation precision).
  * Final documentation for funding bodies and industrial partners in the Canton of Graubünden.

---

## 7. Detailed budget calculation (location Chur, Graubünden, in CHF)

### 7.1. Monthly operating costs for infrastructure and APIs (OPEX for 30 participants)
*Basis of calculation:* with client-side pause detection (Silero VAD) and an average training volume of **300 minutes of active conversation per person and month** (9,000 minutes per month for 30 participants in total):

| Cost item | Specification / provider | Cost per month (CHF) | Cost per year (CHF) |
| :--- | :--- | :--- | :--- |
| **1. Cloud server (Zurich)** | Exoscale CH-DK-2 (8 vCPU, 32 GB RAM, 200 GB NVMe — for LiveKit, DB and Wav2Vec2) | **240 CHF** | **2,880 CHF** |
| **2. AI speech model (speech-to-speech)** | Real-time audio streaming (incl. VAD optimization and prompt caching) | **480 CHF** | **5,760 CHF** |
| **3. Background LLM (learner profile)** | Claude Haiku / Sonnet API (session analysis, vocabulary and plan updates) | **35 CHF** | **420 CHF** |
| **4. Object storage and backups** | Exoscale SOS Zurich (250 GB for HD reference videos and audio database) | **20 CHF** | **240 CHF** |
| **5. AI development tools** | Licences for Claude Pro / Cursor / GitHub Copilot (1 developer) | **65 CHF** | **780 CHF** |
| **6. Domain, SSL, notifications** | `.ch` domain, e-mail/SMS gateway for appointment reminders (30 users) | **15 CHF** | **180 CHF** |
| **7. Recording equipment (one-off)** | Shotgun microphone, lavalier microphone, ring light for voice recordings | — | **450 CHF** *(one-off)* |
| **TOTAL TECHNICAL INFRASTRUCTURE:** | **Base costs for 30 participants** | **855 CHF / month** | **10,710 CHF / year** |

*(Note: during the first 3 development months hardly any speech-API fees arise (about 50–80 CHF/month), so the effective technical costs in the first year amount to **about 9,500 CHF**.)*

---

### 7.2. Total project budget in two scenarios (12 months)

#### Scenario A: regular employment (gross salary of the project lead/developer in Chur: 5,000 CHF/month)
*With employment in Switzerland (for example through a supporting association or a GmbH), the statutory employer contributions (AHV/IV/EO, ALV, FAK GR, BVG, UVG/SUVA) arise in addition to the gross salary; in the Canton of Graubünden they average **+14 %** (700 CHF/month).*

| Budget item (scenario A) | Per month (CHF) | For 12 months (CHF) |
| :--- | :--- | :--- |
| Gross salary of project lead/developer (location Chur) | 5,000 CHF | 60,000 CHF |
| Statutory employer social contributions GR (~14 %) | 700 CHF | 8,400 CHF |
| Technical infrastructure, server (Zurich) and AI APIs | ~792 CHF *(average)* | 9,500 CHF |
| Expense allowance for dialect speakers (recordings) | 100 CHF | 1,200 CHF |
| **TOTAL PROJECT BUDGET (SCENARIO A):** | **6,592 CHF / month** | **79,100 CHF / year** |

*Full cost per participant with 30 people (scenario A): **219.70 CHF/month** (compared with 450–650 CHF/month for conventional in-person courses in Graubünden without a sector focus).*

---

#### Scenario B: voluntary implementation (developer's own contribution — 0 CHF)
*The project lead in Chur does the software development and database building without payment (or declares the working time as an **own contribution** in a funding application).*

| Budget item (scenario B) | Per month (CHF) | For 12 months (CHF) |
| :--- | :--- | :--- |
| Work of project lead/developer (voluntary / own contribution) | 0 CHF | 0 CHF *(value of the own contribution: 60,000 CHF)* |
| Technical infrastructure, server (Zurich) and AI APIs | ~792 CHF *(average)* | 9,500 CHF |
| Recording equipment and expenses for voice recordings | ~42 CHF *(average)* | 500 CHF |
| **TOTAL CASH REQUIREMENT (SCENARIO B):** | **~834 CHF / month** | **10,000 CHF / year** |

*Pure infrastructure cost per participant with 30 people (scenario B): **27.80 CHF/month**.*

---

## 8. Funding strategy and B2B market potential in Graubünden

1. **Cantonal funding bodies and integration programmes:**
   * The project directly serves the goals of the **Fachstelle Integration Graubünden** and of the **Amt für Industrie, Gewerbe und Arbeit (KIGA GR)**: faster lasting labour-market integration of skilled workers, lower accident risk in companies and relief for the unemployment insurance.
   * **Recommendation for funding applications:** submit the total budget according to **scenario A (79,100 CHF)**, show the work of 60,000 CHF as a non-cash **own contribution** and apply for a direct funding contribution of **15,000–20,000 CHF** for infrastructure, Swiss cloud hosting and voice recordings. An own share of about 75 % considerably raises the chances of approval with Swiss foundations and cantonal bodies.
2. **Commercial B2B scaling with industrial companies:**
   * Potential pilot partners within 20 km of Chur: *Hamilton Bonaduz AG*, *EMS-CHEMIE AG (Domat/Ems)*, *TRUMPF Schweiz AG (Grüsch)*, *Oblamatik AG (Chur)* and regional metalworking and trade companies.
   * After a successful pilot, a B2B licence model of **190–250 CHF/month per employee** (including a company-specific technical glossary) allows fully self-sustaining operation from 35 to 40 company users.

## Binding addendum: shared Gemini key pool (Owner decision 2026-12-17)

All ten learners and the Owner use the same global pool of all configured Gemini API keys (`GEMINI_API_KEY` and `GEMINI_API_KEY_1` to `_9`). A key never belongs exclusively to one person. There are no learner-specific API quotas, cost budgets or key isolation. On errors or exhausted provider quotas, the next key of the shared pool is tried. This rule expressly also applies to future paid keys. The rotation cursor is stored atomically in D1. Learning progress and stored corrections remain separated per learner; this functional data separation is not a separation of provider keys or costs. Provider billing, terms of use and legal requirements continue to apply to the entire shared pool.
