# Streaming voice prototype

Status: implemented behind a server-side feature flag; disabled by default. The existing turn-by-turn dialogue remains the production fallback.

## Flow

1. The browser posts to /api/live-ticket with the same password used by Practice.
2. The Worker verifies the learning profile and creates a random 256-bit ticket valid for 60 seconds. Only its SHA-256 hash and expiry are stored in D1; expired tickets are cleaned up on ticket creation.
3. The browser opens /api/live with the ticket in the WebSocket subprotocol, not in the URL. The Worker checks Origin and atomically consumes the ticket once.
4. The Worker gets the next globally rotated Gemini key from D1 and tries the shared pool until Gemini Live setup succeeds. The API key remains server-side and is sent in the upstream x-goog-api-key header, never in a URL or browser message.
5. The Worker injects the scenario-specific system instruction, requests audio output and input/output transcriptions, and proxies PCM audio frames. The browser sends mono 16 kHz PCM and plays returned 24 kHz PCM.
6. Gemini session-resumption handles are kept in browser memory. On reconnect, the browser supplies the handle and previous key slot; the Worker tries that slot first to preserve provider session affinity, then tries the remaining shared pool. This is session continuity, not a learner-to-key assignment.
7. On stop, the browser sends the in-memory transcript to /api/analyze. The app persists only the resulting corrections/progress, not the raw audio or full transcript.
8. Streaming connection/setup, first-audio latency and per-key failures are written to D1 as live.model, live.turn and live.key_error events.

## Configuration

- STREAMING_VOICE_ENABLED defaults to false in wrangler.toml.
- LIVE_VOICE_MODEL defaults to gemini-3.8-live.
- To enable the route for a controlled technical test, set STREAMING_VOICE_ENABLED=true in the Worker environment. Do not enable it for learners until the gates below pass.
- Every configured Gemini key slot is shared by all learners and the Owner. No key is reserved, no per-learner API quota or spending partition exists, and the same rule applies to future paid keys.

## Known limitations and acceptance gates

- The project keys give no access to any Live model (Owner, 2026-12-24), so this path cannot run.
- The live route has not yet completed an end-to-end production-key session test through Cloudflare Workers. The flag therefore remains off.
- Physical Android/iOS microphone, speaker, Bluetooth and network interruption tests are pending.
- Session resumption is implemented but has not been verified against a real Gemini Live session; reconnect may fail if the provider does not accept the handle for the selected project/key.
- The prototype speaks Swiss Standard German per system instruction. It does not claim verified Churerdeutsch pronunciation. Use the voice benchmark and native-speaker recordings before selecting a production voice.
- A streaming session can be interrupted by Worker/provider/network lifecycle. Keep the turn-by-turn path available.
- No per-learner usage limits may be added as a workaround for shared provider quotas.

## Safe rollout

1. Run a controlled Owner-only technical session with STREAMING_VOICE_ENABLED=true.
2. Verify setup, input/output audio, transcriptions, stop/analysis, key fallback, session resume, p95 first-audio latency and cost accounting.
3. Repeat on physical Android and iOS devices.
4. Complete native-speaker and privacy/legal review.
5. Only then consider enabling the flag for the learner pilot.
