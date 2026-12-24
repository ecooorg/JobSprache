# Voice model benchmark

Status: prepared; listening and native-speaker scoring are still pending. This document records candidates and a reproducible comparison protocol. Prices were checked on 17 December 2026 and must be refreshed before a purchasing decision.

**Availability:** the project keys give no access to a Gemini Live model (Owner, 2026-12-24). A Live candidate can be measured only with other access.

## Fixed phrase set

`app/data/voice-eval.json` contains 20 clean German phrases, two per each of the ten scenarios. The same text, order, microphone setup and output device must be used for every candidate. Each phrase still needs an authentic Churerdeutsch reference recording and native-speaker review; no synthetic recording is labelled as a reference.

## Candidates

| Candidate | Realtime architecture | Published price snapshot | Dialect position | Main unknown |
|---|---|---:|---|---|
| Google Gemini Live `gemini-3.8-live` | Bidirectional WebSocket, native audio, interruption and transcription | Model Garden: $3 / 1M input audio tokens and $12 / 1M output audio tokens. At 25 tokens/sec, 60 seconds of input plus 60 seconds of output is about $0.0225 before accumulated context, text/transcription and other tokens. | German is supported; no published Churerdeutsch verification found. | Actual Chur dialect quality, context-window cost growth, latency from Switzerland |
| OpenAI Realtime `gpt-realtime-2.1` | WebRTC or WebSocket speech-to-speech | $32 / 1M input audio tokens and $64 / 1M output audio tokens; token use depends on speech duration and session context. | No published Churerdeutsch verification found. | Chur dialect fidelity, total cost per 10-minute session |
| OpenAI GPT-Live `gpt-live-1.1` | Managed live voice session | $0.05/min active and $0.02/min standby; backend model/tool charges are separate. | No published Churerdeutsch verification found. | Whether the managed session can meet strict coaching and dialect instructions |
| Suisse Speech voice agent | Single bidirectional WebSocket; STT + agent + TTS | CHF 0.33/min connected session. | The voice-agent dialect selector currently exposes standard, Zürich, Bern, Basel and Lucerne; Graubünden is not selectable in this voice-agent mode. | Actual Chur/Graubünden quality, vendor/data processing terms, technical vocabulary |
| Suisse Speech streaming STT + TTS | Separate WebSocket STT and streaming TTS components; JobSprache would keep Gemini 3.1/3.5 as the dialogue model | STT from CHF 1.35/hour of audio; realtime TTS CHF 6.85/hour of generated audio (CHF 0.114/min). Add Gemini text-model costs. | TTS catalogue lists graubuenden as supported/best-effort; only Zürich, Bern, Basel and Lucerne are hand-tuned/verified. | End-to-end turn latency, how well the STT/TTS pair handles actual Churerdeutsch, reconnect and orchestration complexity |
| Current browser speech synthesis | Browser/device TTS after Gemini text reply | No separate speech API charge | Depends on installed device voices; not a dialect reference | Large device-to-device variation; no true full-duplex conversation |

Pricing and capability sources:
- Google Gemini Live overview: https://ai.google.dev/gemini-api/docs/live-api
- Google Gemini Live model: https://docs.cloud.google.com/gemini/platform/models/gemini/3-8-live
- Google Model Garden pricing: https://cloud.google.com/model-garden/pricing
- OpenAI Realtime guide: https://developers.openai.com/api/docs/guides/realtime
- OpenAI API pricing: https://developers.openai.com/api/docs/pricing
- Suisse Speech docs: https://suisse-speech.ch/docs/
- Suisse Speech voice agents: https://suisse-speech.ch/docs/voice-agents/
- Suisse Speech streaming TTS dialect catalogue: https://suisse-speech.ch/docs/text-to-speech/
- Suisse Speech streaming STT: https://suisse-speech.ch/docs/speech-to-text/
- Suisse Speech pricing: https://suisse-speech.ch/

**Important:** the per-minute estimates above are not directly comparable. Gemini and Realtime are token-metered and the session context can be billed repeatedly; GPT-Live and Suisse Speech list connected-session rates. A measured 10-minute session and the actual provider usage ledger are required before deciding.

## Measurement protocol

1. Run all 20 phrases through each candidate with the same Chur-region network and device.
2. Record time to first audio, full response duration, reconnects, interruptions, dropped frames and successful connection rate.
3. Record actual input/output audio duration, text tokens, accumulated-context tokens and provider invoice/usage data. Do not infer costs from wall-clock time alone.
4. Have at least one native Churerdeutsch speaker score pronunciation, grammar, prosody, intelligibility and technical term pronunciation. Score each from 1 to 5; separately mark incorrect or non-Chur dialect forms.
5. Repeat each phrase three times. Keep raw score sheets and the exact model/version/voice settings.
6. Do not promote a candidate unless it meets: zero forbidden dialect forms, no critical technical-term errors, >=4/5 mean native-speaker score, and stable 10-minute sessions.

## Recording specification

Reference recordings must be recorded by a consenting native speaker, not generated by TTS. Save lossless mono PCM WAV at 24 kHz or better, quiet room, fixed microphone distance, one phrase per file. Keep the speaker's consent and licence metadata separate from the audio file. Do not record learners or collect biometric video. A reference audio file is not approved until a native speaker has checked the wording and dialect.

## Decision

No provider is selected for production yet. The first technical spike should compare Gemini Live 3.8 against a composed Suisse Speech STT + Gemini 3.1/3.5 + Suisse Speech streaming TTS pipeline. The latter is more promising for Churerdeutsch because its TTS catalogue includes graubuenden (best-effort), while the Suisse Speech voice-agent endpoint itself does not expose that dialect. Retain the current turn-by-turn path as fallback; OpenAI Realtime remains a benchmark candidate. The final choice depends on native-speaker listening, privacy/legal review and measured end-to-end session cost.
