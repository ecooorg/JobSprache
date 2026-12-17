# Roadmap

Stages and completion criteria: `PLAN.md`.

| Stage | Status |
|---|---|
| 0 Order and automation | done; version 0.7.3 |
| 1 Diagnostics | done; global D1 key rotation, model/key success/failure counts, median and p95 |
| 2 Language base | built: 538 sourced records, 10 scenarios; 217 dialect entries marked approved; remaining reviews are explicit |
| 3 Voice selection | benchmark prepared in `VOICE_BENCHMARK.md`; 20 phrase set ready; listening test and native-speaker scores pending; provider shortlist documented |
| 4 Voice dialogue | turn-by-turn Gemini production path; feature-flagged Gemini Live WebSocket proxy/client with one-time hashed tickets and session resumption added; disabled by default pending real-key integration and device tests; see `STREAMING_DESIGN.md` |
| 5 Learning algorithms | built: FSRS, feedback, mistake repetition, next-scenario selection |
| 6 Quality control | built: 100-sentence live gate; false-correction threshold tightened to 5% |
| 7 Extension | mobile Chromium emulation added; pending physical device tests, native-speaker voice review, Swiss privacy/legal review and learner pilot |

Owner policy: all ten learner profiles and the Owner share every configured Gemini key. No key slot is reserved for the Owner or assigned to a learner; any configured slot can activate live mode. There are no per-learner provider quotas or spending partitions, including for future paid keys. Learner access codes are derived from APP_PASSPHRASE, not a Gemini key. Learning records remain separated by learner. Legal, pilot and pronunciation gates are documented in LEGAL_REVIEW_CHECKLIST.md, PILOT_PLAN.md and PRONUNCIATION_EVALUATION.md.
