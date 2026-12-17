# Roadmap

Stages and completion criteria: `PLAN.md`.

| Stage | Status |
|---|---|
| 0 Order and automation | done; version 0.7.2 |
| 1 Diagnostics | done; global D1 key rotation, model/key success/failure counts, median and p95 |
| 2 Language base | built: 538 sourced records, 10 scenarios; 217 dialect entries marked approved; remaining reviews are explicit |
| 3 Voice selection | benchmark prepared in `VOICE_BENCHMARK.md`; 20 phrase set ready; listening test and native-speaker scores pending; provider shortlist documented |
| 4 Voice dialogue | turn-by-turn Gemini production path; feature-flagged Gemini Live WebSocket proxy/client added, disabled by default pending live integration and reconnect tests |
| 5 Learning algorithms | built: FSRS, feedback, mistake repetition, next-scenario selection |
| 6 Quality control | built: 100-sentence live gate; false-correction threshold tightened to 5% |
| 7 Extension | mobile Chromium emulation added; pending physical device tests, pronunciation scoring validation, Swiss privacy/legal review and learner pilot |

Owner policy: all learners and the Owner share every configured Gemini key. No key is assigned to a learner, and no learner has an individual provider quota or spending partition. This applies to future paid keys as well. Learning records remain separated by learner.
