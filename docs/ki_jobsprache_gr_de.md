# TECHNISCHES ANGEBOT UND PFLICHTENHEFT (Version 5.1)

> **Status-Hinweis (17.12.2026):** Dieses Dokument beschreibt eine langfristige Zielvision und eine frühere Förder-/Architekturplanung, nicht den aktuellen Implementierungs- oder Betriebsstand. Die Kamera-/MediaPipe-Funktionen, LiveKit, Exoscale/Zürich, ausschliesslich Schweizer Datenhaltung, PostgreSQL/pgvector und Wav2Vec2 sind im aktuellen MVP nicht implementiert bzw. ausdrücklich zurückgestellt. Die produktive Anwendung läuft auf Cloudflare Workers und D1; die aktuelle D1-Primärregion ist WEUR (Westeuropa), keine bestätigte Schweizer Datenresidenz. Die Anwendung ist audio-only; die Aussprachebewertung ist deaktiviert. Für den tatsächlichen Stand gelten README.md, docs/PLAN.md, docs/ROADMAP.md und docs/EXECUTION_STATE.md. Dieses Dokument bleibt als langfristige Vision erhalten und darf nicht als Nachweis für bereits vorhandene Funktionen, Hosting-Standorte oder Rechtskonformität verwendet werden.

## Projekt: «KI-JobSprache GR» — Interaktiver KI-Sprachcoach für Bündnerdeutsch mit Fokus auf Technik, Industrie und Gewerbe

**Dokumentversion:** 5.1 (Finalisierte Projektfassung)  
**Datum:** Dezember 2026  
**Projektstandort und Pilotregion:** Chur, Kanton Graubünden, Schweiz  
**Zielgruppe:** Pilotgruppe von 30 Teilnehmenden (skalierbar für B2B-Firmenkunden)  
**Rechtlicher Rahmen und Datenschutz:** Schweiz (volle Konformität mit dem revidierten Datenschutzgesetz **revDSG**, Datenhaltung ausschliesslich in Zürich).

---

## 1. Projektübersicht und Positionierung

**KI-JobSprache GR** (*«Bündnerdeutsch für Technik & Industrie» / «Dialäkt-Coach für d'Werkstatt»*) ist ein verzögerungsarmer, sprachgesteuerter KI-Tutor zur beschleunigten sprachlichen und fachlichen Integration von Fachkräften in den Industrie- und Gewerbebetrieben des Kantons Graubünden (Wirtschaftsraum Chur – Landquart – Domat/Ems).

Im Gegensatz zu klassischen Sprachkursen, die sich auf Standarddeutsch (*Hochdeutsch*) und Alltagssituationen beschränken, trainiert das System gezielt den **gesprochenen Dialekt des Bündner Rheintals (Churerdeutsch)** mit Schwerpunkt auf Arbeitssicherheit, Maschinenbedienung, Instandhaltung und Teamkommunikation in der Produktion.

### Kernfunktionen und Alleinstellungsmerkmale:
1. **Echtzeit-Sprachdialog ohne Bedienhürden (Audio-First, Latenz < 550 ms):** Kontinuierliches Gespräch im *Hands-Free*-Modus ohne Drücken von Senden-Tasten. Der KI-Coach hört aktiv zu, korrigiert Fehler unmittelbar, erklärt dialektale Besonderheiten und wiederholt Sätze auf Wunsch in angepasstem Sprechtempo.
2. **Entkoppelte Datenkanäle (Decoupled Architecture):** Der Audiokanal arbeitet mit höchster Priorität und minimaler Latenz. Live-Untertitel, hochdeutsche Übersetzungen sowie visuelle Elemente laufen asynchron im Hintergrund, ohne den Redefluss zu bremsen.
3. **Akustische Ausspracheanalyse:** Das System bewertet nicht nur den semantischen Inhalt, sondern analysiert die tatsächliche Phonetik der Lernenden, um Akzente abzubauen und die spezifische Lautbildung sowie Melodik des Bündnerdeutschen zu festigen.
4. **Optionaler Avatar und lokales Mimik-Tracking:** Im Standardmodus läuft ein ressourcenschonender 2.5D/3D-Avatar direkt im Browser ohne Server-Latenz. Bei Bedarf lassen sich hochauflösende Referenzvideos zur Lippenartikulation von Muttersprachlern einblenden. Eine optionale Kameraanalyse der Mundbewegung erfolgt **zu 100 % lokal im Browser des Endgeräts** (keine Übertragung von Biometriedaten).
5. **Individuelles Langzeitgedächtnis und adaptiver Lernplan:** Isolierte Lernprofile für alle 30 Teilnehmenden speichern den Wortschatz, wiederkehrende Fehler sowie individuelle Zeitpläne für kurze Mikro-Lerneinheiten.
6. **Technisch-industrielle Fachausrichtung (80 % Kerninhalt):** Massgeschneidertes Vokabular für CNC-Fachkräfte, Polymechaniker, Automatiker, Elektriker, Konstrukteure, Instandhalter sowie Mitarbeitende in Robotik und Logistik (erweiterbar um Alltags- und Verwaltungsmodule).

---

## 2. Systemarchitektur für minimale Latenz (Low-Latency Voice Pipeline)

Um Verzögerungen von 3 bis 5 Sekunden zu vermeiden, wie sie bei mehrstufigen Kaskaden (*STT -> Text-LLM -> TTS -> Video-Rendering*) auftreten, nutzt **KI-JobSprache GR** eine **direkte Sprach-zu-Sprach-Architektur (Native Speech-to-Speech)** mit getrennten Datenströmen.

### 2.1. Primärer Echtzeit-Kanal (Real-Time Audio, Latenz 450–650 ms)
* **WebRTC-Medienserver:** **LiveKit Server** (gehostet auf einem dedizierten Server in Zürich). Gewährleistet bidirektionale UDP-Audioübertragung inklusive Rauschunterdrückung für laute Umgebungen.
* **Clientseitige Spracherkennung (Client-Side VAD):** **Silero VAD (WebAssembly im Browser)**. Erkennt Sprachbeginn und -ende unmittelbar auf dem Gerät des Nutzers, filtert Sprechpausen heraus und reduziert die API-Kosten um bis zu 65 %.
* **Direktes Sprachmodell (Native Speech-to-Speech API):** **OpenAI Realtime API (`gpt-realtime` / `gpt-audio`)** mit europäischem/schweizerischem Routing und strikter **Zero-Data-Retention-Vereinbarung (ZDR)**.
  * *Technischer Vorteil:* Das Modell verarbeitet den Audiostrom direkt und generiert unmittelbar die gesprochene Antwort ohne den Umweg über Text. Dadurch bleiben Intonation, Sprechtempo und Zögern der Lernenden für die KI hörbar.
  * *Dialektsteuerung:* Über System-Prompts und hinterlegte Audio-Referenzen (*Few-Shot Audio Prompting*) wird die Sprachausgabe präzise auf *Churerdeutsch* kalibriert.

### 2.2. Sekundärer asynchroner Kanal (Text, Phonetik, Lernprofil)
Läuft parallel über WebSocket, ohne die Sprachausgabe zu verzögern:
* **Akustische Aussprachebewertung (GOP – Goodness of Pronunciation):** Eine lokal auf dem Server in Zürich betriebene **Wav2Vec2-XLSR-53-Instanz** (feinjustiert auf den Schweizer Dialektkorpus *SDS-200*). Vergleicht das Spektrogramm der Lernenden mit Referenzaufnahmen aus Graubünden und markiert problematische Laute (z. B. Diphthonge *ie, ue, üe* oder velares *ch*).
* **Live-Transkript und Hochdeutsch-Hilfe:** Parallel zur Sprachausgabe werden Dialekttext und hochdeutsche Entsprechung im Browser angezeigt.
* **Langzeitgedächtnis (Student Memory Engine):** Nach jedem Gesprächsabschnitt aktualisiert ein Hintergrund-Agent (**Claude Haiku 4.5 / 5.5**) die Vektordatenbank **PostgreSQL + pgvector** (Standort Zürich), erfasst gelernte Fachbegriffe sowie Fehlerquellen und passt die nächste Lektion an.

### 2.3. Visueller Kanal (Avatar und Artikulationshilfe)
* **Leichtgewichtiger Browser-Avatar (0 ms Latenz):** Ein Vektor- oder WebGL-basierter Avatar läuft direkt im Client-Browser und synchronisiert die Lippenbewegung anhand der Phoneme des eingehenden Audiostroms.
* **Artikulations-Referenzvideos (HD on Demand):** Bei schwierigen Fachbegriffen kann die lernende Person per Klick oder Sprachbefehl (*«Zeig mir das»*) eine kurze HD-Nahaufnahme der Mundartikulation eines Muttersprachlers aus der lokalen Datenbank abrufen.
* **Mimik-Tracking der Lernenden (100 % Edge-Privacy):** Bei aktivierter Webcam läuft **MediaPipe Face Landmarker** ausschliesslich im Arbeitsspeicher des Nutzerbrowsers. Es werden keinerlei Videodaten an den Server gesendet; lediglich anonymisierte numerische Parameter (z. B. Lippenrundung) dienen der lokalen Rückmeldung.

---

## 3. Fachmodule und Dialektstandard

### 3.1. Dialektbasis im ersten Projektjahr
* **Leitdialekt:** **Churerdeutsch** (Bündner Rheintal: Chur, Landquart, Domat/Ems, Bad Ragaz) — das industrielle Zentrum des Kantons Graubünden.
* **Skalierbarkeit:** Die modulare Datenbankstruktur erlaubt die spätere Ergänzung weiterer Idiome wie *Walserdeutsch* (Davos, Prättigau) oder benachbarter Dialekte (*St. Galler Deutsch, Zürichdeutsch*).

### 3.2. Branchenspezifische Lernmodule (10 Schwerpunkte)
80 % der Inhalte fokussieren auf technische und industrielle Arbeitsfelder:
1. **CNC-Fertigung und Zerspanung:** Maschinenbedienung, Toleranzen, technische Zeichnungen, Werkzeuge, Messmittel.
2. **Instandhaltung und Reparatur:** Störungsdiagnose, Baugruppenwechsel, Hydraulik, Pneumatik, Wartungspläne.
3. **Automation, Fördertechnik und Robotik:** Fliessbandprozesse, Sensorik, Steuerungsneustart, Zusammenarbeit mit Industrierobotern.
4. **Elektrotechnik und Montage:** Schaltpläne lesen, Schaltschrankbau, Spannungsprüfung, Kabelkennzeichnung.
5. **Konstruktion und CAD:** Besprechung von 3D-Modellen, Stücklisten, Passungen und Änderungsmitteilungen.
6. **Arbeitssicherheit und SUVA-Regeln:** Not-Aus-Prozeduren, persönliche Schutzausrüstung (PSA), Gefahrstoffe, Unfallprävention.
7. **Betriebslogistik und Qualitätssicherung (QS):** Wareneingang, Staplerbetrieb, Ausschussbewertung, Warenausgang.
8. **Bau- und Gebäudetechnik:** Heizung, Lüftung, Sanitär (HLKS), Montageeinsätze vor Ort.
9. **Betrieblicher Arbeitsalltag:** Kommunikation mit dem Schichtleiter, Schichtübergabe, Ferien- und Absenzmeldungen.
10. **Behörden und Alltag (Basismodul):** Grundlegende Gespräche auf der Gemeinde, bei der Bank, beim Arzt oder beim Einkaufen (optional zuschaltbar).

---

## 4. Benutzeroberfläche, Zugang und Datenschutz (revDSG)

* **Plattformunabhängige Web-Applikation (PWA):** Lauffähig in jedem modernen Browser (Chrome, Safari, Firefox, Edge) auf **iOS, Android, Windows, macOS und Linux** ohne App-Store-Installation.
* **Einfacher Zugang:** Teilnehmende und Administratoren erhalten einen persönlichen Link sowie ein individuelles Passwort/PIN (inkl. 2FA- oder Magic-Link-Option) und gelangen direkt in ihren geschützten Lernbereich.
* **Lernenden-Cockpit:**
  * Direktstart-Button für den kontinuierlichen Sprachdialog mit Live-Untertiteln und Aussprache-Feedback.
  * Auswahl des Berufsfelds und konkreter Praxisszenarien (z. B. *«Schichtübergabe an der Verpackungslinie»*).
  * Persönlicher Lernplaner (Wochentage, Erinnerungen per E-Mail/Telegram, Sitzungsdauer 10–30 Minuten).
  * Individuelles Fachwörterbuch mit Audio- und Video-Referenzen.
* **Administrationsbereich:** Verwaltung der 30 Teilnehmenden, Zuweisung von Fachmodulen, anonymisierte Fortschrittsstatistiken auf Gruppenebene sowie Upload neuer Glossare und Mediendateien.
* **Konformität mit dem Schweizer Datenschutzgesetz (revDSG):**
  * Sämtliche Datenbanken, Logs und Mediendateien liegen **ausschliesslich in einem Schweizer Rechenzentrum in Zürich (Exoscale CH-DK-2)**.
  * Die Verarbeitung über externe Speech-APIs erfolgt auf Basis eines **Zero-Data-Retention-Vertrags (ZDR)** ohne Speicherung oder Trainingsnutzung der Audiodaten.
  * Biometrische Gesichtsmerkmale verlassen zu keinem Zeitpunkt das Endgerät der Nutzenden (Edge-AI).

---

## 5. Repository-Architektur und Infrastruktur (Exoscale Zürich)

Zur Sicherstellung einer Gesamtlatenz unter 550 ms werden Backend, WebRTC-Medienserver (LiveKit) und Datenbank gebündelt in der Schweizer Cloud-Zone **Exoscale Zürich (`ch-dk-2`)** betrieben.

### 5.1. Struktur des Monorepositories (`ki-jobsprache-gr/`)

```text
ki-jobsprache-gr/
├── docker-compose.yml               # Orchestrierung aller Dienste in Zürich
├── .env.example                     # Vorlage für API-Schlüssel und DB-Zugänge
├── caddy/
│   └── Caddyfile                    # Reverse Proxy + automatisches SSL (Let's Encrypt)
├── livekit/
│   └── livekit.yaml                 # WebRTC-Serverkonfiguration (Ports, TURN, Codecs)
├── database/
│   └── init.sql                     # Initialisierung PostgreSQL 16 + pgvector + Tabellen
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt             # fastapi, livekit-agents, torch, transformers, asyncpg
│   └── app/
│       ├── main.py                  # REST API + WebSocket-Gateway für Untertitel & Status
│       ├── config.py                # Umgebungsvariablen und ZDR-Parameter
│       ├── agent_worker.py          # LiveKit AI-Worker (Brücke WebRTC <-> Speech API)
│       ├── phonetic_analyzer.py     # Asynchrone Ausspracheanalyse (Wav2Vec2-CH)
│       ├── memory_manager.py        # Verwaltung von pgvector (Fehlerprofil & Wortschatz)
│       ├── scheduler.py             # Individueller Lernplaner und Benachrichtigungen
│       └── prompts/
│           ├── churerdeutsch_core.txt # Kernregeln zur phonetischen Korrektur
│           └── domains/             # Fachglossare (cnc.json, robotik.json, suva.json...)
├── frontend/
│   ├── Dockerfile
│   ├── package.json                 # Next.js 15, LiveKit Client SDK, MediaPipe, Tailwind
│   └── src/
│       ├── app/                     # Login (Magic Link / Passwort), Cockpit, Admin-Panel
│       ├── components/
│       │   ├── VoiceRoom.tsx        # Hauptansicht für Hands-Free-Sprachdialoge
│       │   ├── ClientVAD.tsx        # Lokale Spracherkennung Silero VAD (WebAssembly)
│       │   ├── InteractiveAvatar.tsx # Browser-Avatar mit Phonem-Lippensynchronisation
│       │   ├── ArticulationModal.tsx # Player für HD-Referenzvideos von Muttersprachlern
│       │   └── FaceTrackerEdge.tsx  # Lokales Mimik-Tracking via MediaPipe (Edge)
│       └── lib/
│           └── api.ts               # Schnittstelle zu FastAPI und WebSocket
└── media_storage/                   # Lokaler Speicher für Referenz-Audios/Videos (S3-Mount)
```

### 5.2. Konfiguration `docker-compose.yml` (Server Exoscale Zürich)

```yaml
version: "3.9"

services:
  # 1. Reverse Proxy mit automatischem HTTPS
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

  # 2. Datenbank PostgreSQL 16 + Vektorspeicher pgvector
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

  # 3. Session-Cache und Aufgabenwarteschlange
  redis:
    image: redis:7.2-alpine
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD}
    networks:
      - tutor_net

  # 4. WebRTC-Medienserver LiveKit (minimale Audiolatenz)
  livekit:
    image: livekit/livekit-server:latest
    restart: unless-stopped
    command: --config /etc/livekit.yaml
    ports:
      - "7880:7880"       # WebSocket-Signalisierung
      - "7881:7881"       # WebRTC TCP-Fallback
      - "50000-50100:50000-50100/udp" # Direkte UDP-Medienströme für 30+ Nutzende
    volumes:
      - ./livekit/livekit.yaml:/etc/livekit.yaml
    depends_on:
      - redis
    networks:
      - tutor_net

  # 5. Haupt-Backend API (FastAPI)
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

  # 6. KI-Sprach-Worker (LiveKit Agents + Phonetik-Analyse)
  ai_voice_worker:
    build: ./backend
    restart: unless-stopped
    command: python -m app.agent_worker start
    env_file: .env
    deploy:
      resources:
        limits:
          memory: 6G      # Arbeitsspeicher-Reservierung für Wav2Vec2-CH
    depends_on:
      - livekit
      - postgres
      - redis
    networks:
      - tutor_net

  # 7. Web-Frontend (Next.js PWA)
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

### 5.3. Basiskonfiguration `livekit/livekit.yaml`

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
  empty_timeout: 300      # Automatisches Schliessen nach 5 Min. Inaktivität
  max_participants: 2     # Privater Raum: 1 Lernende/r + 1 KI-Coach
logging:
  level: warn
```

---

## 6. Umsetzungsplan / Roadmap (12 Monate, 1 Projektleiter/Entwickler in Chur)

Die technische Umsetzung erfolgt durch **eine Fachperson** unter Einsatz moderner KI-Entwicklungsassistenten (Cursor / Claude Code). Für die Aufzeichnung der dialektalen Audio- und Video-Referenzen werden lokale Muttersprachler aus dem Raum Chur / Landquart / Domat-Ems (z. B. pensionierte Werkstattmeister, Studierende der *FH Graubünden*) eingebunden.

### Phase I: Softwarekern und Infrastruktur (Monate 1–3)
* **Monat 1 (Infrastruktur und Echtzeit-Sprachmodul):**
  * Bereitstellung des Servers in Zürich (Exoscale), Einrichtung von LiveKit (WebRTC) und Anbindung der Speech-to-Speech-API unter ZDR-Bedingungen.
  * Implementierung von clientseitigem Silero VAD zur Erreichung einer Antwortlatenz unter 600 ms.
  * Entwicklung des pädagogischen System-Prompts für *Churerdeutsch* (Fehlerkorrektur, Erklärung, Wiederholung).
* **Monat 2 (Phonetik, Langzeitgedächtnis und visuelle Ebene):**
  * Integration des akustischen Aussprachemoduls `Wav2Vec2-CH`.
  * Aufbau der Datenbank (`PostgreSQL + pgvector`) für individuelle Fehlerprofile, Wortschatz und Lernpläne von 30 Teilnehmenden.
  * Integration des Browser-Avatars sowie des lokalen Mimik-Trackings (MediaPipe Edge).
* **Monat 3 (Web-Oberfläche, Admin-Panel und Alpha-Test):**
  * Entwicklung des responsiven Web-Cockpits (Desktop & Smartphone) mit Link-/Passwort-Zugang.
  * Aufbau des Administrationsbereichs zur Verwaltung von Glossaren und Teilnehmenden.
  * Technische Belastungs- und Latenztests.

### Phase II: Digitalisierung der Fachdatenbanken und Pilotbetrieb (Monate 4–12)
* **Monate 4–6 (Erste Digitalisierungswelle — 4 technische Basismodule):**
  * Aufnahme von Audio- und Artikulations-Referenzen mit Muttersprachlern (*Churerdeutsch*) für: *Arbeitssicherheit (SUVA)*, *CNC-Fertigung*, *Instandhaltung & Reparatur* sowie *Betrieblicher Arbeitsalltag*.
  * Feinkalibrierung branchenspezifischer Fachbegriffe und Abkürzungen.
  * Start der ersten Kontrollgruppe (10–15 Teilnehmende in Chur) und Auswertung des Feedbacks.
* **Monate 7–9 (Zweite Digitalisierungswelle — 4 spezialisierte Industriemodule):**
  * Aufbau der Fachdatenbanken für: *Automation & Robotik*, *Elektrotechnik & Montage*, *Konstruktion (CAD)* sowie *Betriebslogistik & QS*.
  * Erweiterung auf die volle Gruppengrösse von 30 Teilnehmenden und Optimierung der adaptiven Wiederholungsalgorithmen.
* **Monate 10–12 (Abschlussmodule, Stresstest und B2B-Vorbereitung):**
  * Digitalisierung der Module *Bau- & Gebäudetechnik* sowie *Behörden & Alltag*.
  * Vollständiger Trainingszyklus der 30-köpfigen Pilotgruppe mit Messung des Lernfortschritts (Hörverständnis und Aussprachepräzision).
  * Abschlussdokumentation für Förderstellen und Industriepartner im Kanton Graubünden.

---

## 7. Detaillierte Budgetkalkulation (Standort Chur, Graubünden, in CHF)

### 7.1. Monatliche Betriebskosten für Infrastruktur und APIs (OPEX für 30 Teilnehmende)
*Kalkulationsgrundlage:* Durch clientseitige Pausenerkennung (Silero VAD) und ein durchschnittliches Trainingsvolumen von **300 Minuten aktiver Gesprächszeit pro Person und Monat** (insgesamt 9'000 Minuten/Monat für 30 Teilnehmende):

| Kostenposition | Spezifikation / Anbieter | Kosten pro Monat (CHF) | Kosten pro Jahr (CHF) |
| :--- | :--- | :--- | :--- |
| **1. Cloud-Server (Zürich)** | Exoscale CH-DK-2 (8 vCPU, 32 GB RAM, 200 GB NVMe — für LiveKit, DB und Wav2Vec2) | **240 CHF** | **2'880 CHF** |
| **2. KI-Sprachmodell (Speech-to-Speech)** | Echtzeit-Audiostreaming (inkl. VAD-Optimierung und Prompt-Caching) | **480 CHF** | **5'760 CHF** |
| **3. Hintergrund-LLM (Lernprofil)** | Claude Haiku / Sonnet API (Sitzungsanalyse, Wortschatz- und Plan-Updates) | **35 CHF** | **420 CHF** |
| **4. Objektspeicher & Backups** | Exoscale SOS Zürich (250 GB für HD-Referenzvideos und Audiodatenbank) | **20 CHF** | **240 CHF** |
| **5. KI-Entwicklungswerkzeuge** | Lizenzen für Claude Pro / Cursor / GitHub Copilot (1 Entwickler) | **65 CHF** | **780 CHF** |
| **6. Domain, SSL, Benachrichtigungen** | `.ch`-Domain, E-Mail-/SMS-Gateway für Terminerinnerungen (30 Nutzende) | **15 CHF** | **180 CHF** |
| **7. Aufnahme-Equipment (einmalig)** | Richtmikrofon, Lavalier-Mikrofon, Ringleuchte für Sprachaufnahmen | — | **450 CHF** *(einmalig)* |
| **TOTAL TECHNISCHE INFRASTRUKTUR:** | **Basiskosten für 30 Teilnehmende** | **855 CHF / Mt.** | **10'710 CHF / Jahr** |

*(Hinweis: Während der ersten 3 Entwicklungsmonate fallen kaum Speech-API-Gebühren an (ca. 50–80 CHF/Mt.), sodass sich die effektiven technischen Kosten im ersten Jahr auf **ca. 9'500 CHF** belaufen).*

---

### 7.2. Gesamtbudget des Projekts in zwei Szenarien (12 Monate)

#### Szenario A: Reguläre Anstellung (Bruttolohn Projektleiter/Entwickler in Chur: 5'000 CHF/Mt.)
*Bei einer Anstellung in der Schweiz (z. B. über einen Trägerverein oder eine GmbH) fallen zusätzlich zum Bruttolohn die gesetzlichen Arbeitgeberbeiträge (AHV/IV/EO, ALV, FAK GR, BVG, UVG/SUVA) an, welche im Kanton Graubünden durchschnittlich **+14 %** (700 CHF/Mt.) betragen.*

| Budgetposition (Szenario A) | Pro Monat (CHF) | Für 12 Monate (CHF) |
| :--- | :--- | :--- |
| Bruttolohn Projektleiter/Entwickler (Standort Chur) | 5'000 CHF | 60'000 CHF |
| Gesetzliche Sozialleistungen Arbeitgeber GR (~14 %) | 700 CHF | 8'400 CHF |
| Technische Infrastruktur, Server (Zürich) und KI-APIs | ~792 CHF *(Durchschnitt)* | 9'500 CHF |
| Aufwandsentschädigung für Dialekt-Sprecher (Aufnahmen) | 100 CHF | 1'200 CHF |
| **GESAMTBUDGET PROJEKT (SZENARIO A):** | **6'592 CHF / Mt.** | **79'100 CHF / Jahr** |

*Vollkosten pro Teilnehmendem bei 30 Personen (Szenario A): **219.70 CHF/Monat** (im Vergleich zu 450–650 CHF/Monat für herkömmliche Präsenzkurse in Graubünden ohne Branchenfokus).*

---

#### Szenario B: Ehrenamtliche Umsetzung (Eigenleistung Entwickler — 0 CHF)
*Der Projektleiter in Chur übernimmt Softwareentwicklung und Datenbankaufbau unentgeltlich (bzw. deklariert seine Arbeitszeit als **Eigenleistung** im Rahmen eines Förderantrags).*

| Budgetposition (Szenario B) | Pro Monat (CHF) | Für 12 Monate (CHF) |
| :--- | :--- | :--- |
| Arbeitsleistung Projektleiter/Entwickler (Ehrenamt / Eigenleistung) | 0 CHF | 0 CHF *(Wert der Eigenleistung: 60'000 CHF)* |
| Technische Infrastruktur, Server (Zürich) und KI-APIs | ~792 CHF *(Durchschnitt)* | 9'500 CHF |
| Aufnahme-Equipment und Spesen für Sprachaufnahmen | ~42 CHF *(Durchschnitt)* | 500 CHF |
| **GESAMT-BARMITTELBEDARF (SZENARIO B):** | **~834 CHF / Mt.** | **10'000 CHF / Jahr** |

*Reine Infrastrukturkosten pro Teilnehmendem bei 30 Personen (Szenario B): **27.80 CHF/Monat**.*

---

## 8. Förderstrategie und B2B-Marktpotenzial in Graubünden

1. **Kantonale Förderstellen und Integrationsprogramme:**
   * Das Projekt zahlt direkt auf die Ziele der **Fachstelle Integration Graubünden** sowie des **Amtes für Industrie, Gewerbe und Arbeit (KIGA GR)** ein: schnellere nachhaltige Arbeitsmarktintegration von Fachkräften, Senkung des Unfallrisikos in Betrieben und Entlastung der Arbeitslosenversicherung.
   * **Empfehlung für Förderanträge:** Einreichung des Gesamtbudgets gemäss **Szenario A (79'100 CHF)**, wobei die Arbeitsleistung von 60'000 CHF als unbare **Eigenleistung** ausgewiesen und ein direkter Förderbeitrag von **15'000–20'000 CHF** für Infrastruktur, Schweizer Cloud-Hosting und Sprachaufnahmen beantragt wird. Eine Eigenbeteiligung von rund 75 % erhöht die Bewilligungschancen bei Schweizer Stiftungen und kantonalen Stellen erheblich.
2. **Kommerzielle B2B-Skalierung bei Industriebetrieben:**
   * Potenzielle Pilotpartner im Umkreis von 20 km um Chur: *Hamilton Bonaduz AG*, *EMS-CHEMIE AG (Domat/Ems)*, *TRUMPF Schweiz AG (Grüsch)*, *Oblamatik AG (Chur)* sowie regionale Metallbau- und Handwerksbetriebe.
   * Nach erfolgreichem Pilotabschluss ermöglicht ein B2B-Lizenzmodell von **190–250 CHF/Monat pro Mitarbeitendem** (inklusive firmenspezifischem Fachglossar) bereits ab 35 bis 40 Firmennutzenden einen vollständig selbsttragenden Betrieb.


## Verbindliche Ergänzung: gemeinsamer Gemini-Schlüsselpool (Owner-Entscheid 17.12.2026)

Alle zehn Lernenden und der Owner verwenden denselben globalen Pool aus sämtlichen konfigurierten Gemini-API-Schlüsseln (`GEMINI_API_KEY` und `GEMINI_API_KEY_1` bis `_9`). Ein Schlüssel gehört niemals exklusiv zu einer Person. Es gibt keine lernendenbezogenen API-Kontingente, Kostenbudgets oder Schlüssel-Isolation. Bei Fehlern oder erschöpften Provider-Kontingenten wird der nächste Schlüssel des gemeinsamen Pools versucht. Diese Regel gilt ausdrücklich auch für zukünftige kostenpflichtige Schlüssel. Der Rotationszeiger wird atomar in D1 gespeichert. Lernfortschritt und gespeicherte Korrekturen bleiben weiterhin pro Lernendem getrennt; diese fachliche Datentrennung ist keine Trennung der Provider-Schlüssel oder -Kosten. Provider-Abrechnung, Nutzungsbedingungen und gesetzliche Anforderungen gelten weiterhin für den gesamten gemeinsamen Pool.
