# KI-JobSprache GR 🇨🇭
**Bündnerdeutsch für Technik & Industrie — Dialäkt-Coach für d'Werkstatt**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Hosting: Exoscale Zürich](https://img.shields.io/badge/Hosting-Exoscale%20Z%C3%BCrich%20(ch--dk--2)-red.svg)](https://www.exoscale.com/)
[![Compliance: revDSG](https://img.shields.io/badge/Privacy-Swiss%20revDSG%20Compliant-green.svg)](#datenschutz--revdsg)
[![Status: Active Development](https://img.shields.io/badge/Status-Pilot%20Phase%20(Chur)-orange.svg)](#roadmap)

**KI-JobSprache GR** ist eine interaktive, KI-gestützte Sprach- und Integrationsplattform für Fachkräfte im Kanton Graubünden. Das System trainiert den regionalen Dialekt (**Churerdeutsch / Bündnerdeutsch**) mit Fokus auf **technische, industrielle und handwerkliche Berufsfelder** (Maschinenbau, CNC, Robotik, Instandhaltung, Produktion).

---

## 🎯 Kernfunktionen

* **Hands-Free Echtzeit-Sprachdialog (< 550 ms Latenz):** Natürliche Konversation ohne «Senden»-Buttons über WebRTC (`LiveKit`) und clientseitige Spracherkennung (`Silero VAD`).
* **Akustische Aussprache-Analyse (Phonem-Level):** Bewertung der tatsächlichen Aussprache und Artikulation mittels `Wav2Vec2-CH` anstelle einer reinen Text-Transkription.
* **Asynchroner visueller Kanal:** Optionale 2.5D/3D-Avatar-Lip-Sync-Ansicht und abrufbare HD-Referenzvideos echter Bündner Muttersprachler für komplexe Laute.
* **Client-Side Mimik-Tracking (100 % Edge):** Lokale Analyse der Mundstellung über die Webcam (`MediaPipe` im Browser) — **keine Übertragung biometrischer Videodaten an den Server**.
* **10 Berufsspezifische RAG-Module:** Fokus auf Werkstatt-, Produktions- und Sicherheitsvokabular (70 % Technik & Industrie, 30 % Bau, Gastronomie, IT, Verwaltung).
* **Langzeitgedächtnis & Adaptiver Lernplan:** Isolierte Vektor-Profile (`pgvector`) für bis zu 30 Teilnehmende pro Kohorte mit individuellem Zeitplan-Scheduler.

---

## 🏗 Systemarchitektur

Um Latenzen unter 550 ms zu garantieren, sind Echtzeit-Audio und visuelle Hilfsmittel strikt voneinander entkoppelt (*Decoupled Architecture*):

```text
[Browser / PWA (Smartphone & PC)]
  ├── Audio Stream (WebRTC + Silero VAD) ──► [LiveKit Server (Zürich)] ──► [Native Speech-to-Speech AI]
  ├── Data Channel (Subtitles / Hochdeutsch) ◄──────────────────────────────────────┘
  └── Webcam Tracking (Local MediaPipe) ──► [Nur Text-Metadaten] ──► [FastAPI Backend & pgvector]
```

### Technologie-Stack
* **Frontend:** Next.js (PWA), TypeScript, LiveKit Client SDK, MediaPipe FaceMesh (Edge)
* **Backend & AI-Worker:** Python 3.12, FastAPI, LiveKit Agents SDK, `Wav2Vec2-CH-Phoneme`
* **Datenbank & Cache:** PostgreSQL 16 + `pgvector` (Langzeitgedächtnis), Redis 7
* **Infrastruktur:** Exoscale Cloud (`ch-dk-2`, Zürich), Caddy Reverse Proxy (Auto-HTTPS)

---

## 📂 Projektstruktur

```text
jobsprache/
├── docker-compose.yml          # Produktions-Setup für Exoscale Zürich
├── .env.example                # Vorlage für API-Keys und Zugangsdaten
├── caddy/
│   └── Caddyfile               # Reverse Proxy & TLS-Konfiguration
├── livekit/
│   └── livekit.yaml            # WebRTC SFU-Server Konfiguration
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py             # FastAPI Entrypoint & Auth (Link + Passwort)
│       ├── agent_worker.py     # Echtzeit-Sprachagent (Churerdeutsch)
│       ├── phonetics.py        # Akustische Aussprache-Prüfung
│       ├── memory.py           # Schülerprofil & Fehler-Extraktion (pgvector)
│       └── scheduler.py        # Individueller Lernplan-Dienst
├── frontend/
│   ├── Dockerfile
│   └── src/
│       ├── components/
│       │   ├── VoiceStage.tsx  # WebRTC Audio + Silero VAD
│       │   ├── AvatarView.tsx  # 2.5D/3D Lip-Sync & Referenzvideos
│       │   └── FaceTracker.tsx # Lokales MediaPipe-Tracking (Browser-only)
│       └── pages/
│           ├── index.tsx       # Schüler-Lernraum
│           └── admin.tsx       # Kohorten-Verwaltung (bis 30 Teilnehmende)
└── database/
    ├── init.sql                # PostgreSQL + pgvector Schema
    └── rag_glossaries/         # JSON-Fachwörterbücher (Maschinenbau, CNC, etc.)
```

---

## 🚀 Schnellstart (Lokale Entwicklung & Deployment)

### Voraussetzungen
* Docker & Docker Compose (`v2.20+`)
* Server-Instanz in der Schweiz (empfohlen: **Exoscale Zürich**, min. 4 vCPU / 16 GB RAM)
* Offene Firewall-Ports: `80/tcp`, `443/tcp`, `7881/tcp`, `50000-50100/udp` (WebRTC)

### Installation

1. **Repository klonen:**
   ```bash
   git clone https://github.com/ecooorg/jobsprache.git
   cd jobsprache
   ```

2. **Umgebungsvariablen konfigurieren:**
   ```bash
   cp .env.example .env
   nano .env
   ```
   *(Tragen Sie hier Ihre API-Schlüssel für das Sprachmodell, LiveKit-Keys und Datenbank-Passwörter ein.)*

3. **Container starten:**
   ```bash
   docker compose up -d --build
   ```

4. **Datenbank & Fachglossare initialisieren:**
   ```bash
   docker compose exec backend python -m app.seed_glossaries
   ```

---

## 🔒 Datenschutz & revDSG-Konformität

Das Projekt ist vollständig auf die Anforderungen des **Schweizer Datenschutzgesetzes (revDSG)** ausgelegt:
* **Datenhaltung in der Schweiz:** Alle Datenbanken, Audio-Logs und Schülerprofile liegen ausschliesslich auf Servern in **Zürich (Exoscale CH-DK-2)**.
* **Zero-Biometrics-Transfer:** Das optionale Kamera-Tracking zur Kontrolle der Lippen- und Zungenstellung läuft zu 100 % lokal auf dem Endgerät des Nutzers. Es werden keine Videobilder gespeichert oder übertragen.
* **Minimale Datensparsamkeit:** Zugang über pseudonyme Links und persönliche Passwörter ohne Verknüpfung mit Klarnamen in externen KI-APIs.

---

## 🗺 Roadmap (12 Monate — Standort Chur)

* **Monate 1–3 (Core Engineering):** Aufbau der WebRTC-Infrastruktur, Speech-to-Speech-Pipeline (< 550 ms), Phonem-Analyse und PWA-Interface.
* **Monate 4–6 (Industrie-Basismodule):** Digitalisierung der ersten 4 Fachglossare (*Maschinenbau, CNC, Instandhaltung, Arbeitssicherheit*) mit Bündner Muttersprachlern in Chur/Landquart.
* **Monate 7–9 (Erweiterung & Pilotgruppe):** Aufnahme weiterer 6 Berufsfelder; Start der Pilotkohorte mit 30 Teilnehmenden aus der Region Chur / Domat-Ems.
* **Monate 10–12 (Optimierung & Skalierung):** Feinabstimmung der Dialekt-Modelle anhand realer Pilotdaten, Vorbereitung für weitere Bündner Talschaften und Nachbarkantone.

---

## 📄 Dokumentation & Kontakt

* **Detailliertes Pflichtenheft (DE-CH):** [`docs/ki_jobsprache_gr_pflichtenheft_de_ch.md`](docs/ki_jobsprache_gr_pflichtenheft_de_ch.md)
* **Technisches Konzept (RU):** [`docs/ki_jobsprache_gr_tz_ru.md`](docs/ki_jobsprache_gr_tz_ru.md)
* **Projektstandort:** Chur, Kanton Graubünden, Schweiz 🇨🇭

*Beiträge, Feedback aus der Bündner Industrie sowie Kooperationen mit Muttersprachlern sind herzlich willkommen!*
