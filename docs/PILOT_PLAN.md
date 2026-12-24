# Learner pilot plan

**Responsibility: Owner-owned pilot plan.** Status: prepared, not authorised to start. The Owner decides when other people may use the app and is responsible for completing all legal/privacy, linguistic/native-speaker, participant notice/consent, rights and pilot go/no-go items. This does not pause technical development.

## Pilot shape

- Participants: up to ten adult learners (20 to 60 years) from several countries, plus the Owner as administrator.
- Duration: two weeks after all pre-pilot acceptance checks pass.
- Platform: learner's own phone/tablet or laptop; Android Chrome and iOS Safari must be tested on real devices first.
- Scope: ten workplace scenarios, turn-by-turn dialogue, lesson cards, FSRS repetition and feedback in English.
- Credentials and costs: all learners share every configured Gemini key in the global pool. No key is assigned to a learner, and there are no per-learner API quotas, budget partitions or spending caps. The same policy applies to future paid keys. Provider billing is shared; do not promise individual cost attribution.
- Privacy: no camera or screen capture. The current turn-by-turn app does not persist raw audio or a full conversation recording. Learning progress and correction records remain separated by learner. Any change to transcript/audio storage requires a fresh privacy review and notice.

## Owner-coordinated entry gates

1. Swiss privacy/legal checklist signed off; data locations and processor contracts approved.
2. Learner information and consent notice published, including shared provider pool and third-party audio processing.
3. Native Churerdeutsch speaker has reviewed the phrase set and reference recordings.
4. The turn-by-turn voice mode tested on real Android/iOS devices, including interruption, reconnect and text fallback; streaming too if it is ever enabled.
5. No open critical/high security, privacy or reliability defects.
6. CI, quality gate and production health are green.
7. The Gemini key pool is on the paid tier.

## Test sessions

Each learner completes:
- one first conversation as a baseline (the app has no placement test);
- at least three workplace scenarios (handover, safety/Not-Halt, technical fault);
- two lesson/repetition sessions;
- one ten-minute conversation, including at least one interruption and a recovery from a network interruption if the streaming prototype is enabled.

Do not ask participants to disclose employer-confidential information, customer data, medical information or other sensitive personal data. Use fictional equipment and workplace details.

## Measurements

Collect only the minimum needed:
- completion and connection success rate;
- median and p95 time to first audio and response;
- model/key fallback frequency at pool level, never a per-learner key assignment;
- seeded error detection and false-correction rate;
- native-speaker review of dialect forms and technical vocabulary;
- learner-rated usefulness, intelligibility and confidence;
- lesson completion and spaced-repetition follow-through.

Do not retain raw learner audio for the pilot. If a later research phase requires recordings, obtain separate explicit consent, define retention/deletion and complete legal review first.

## Exit criteria

- No critical privacy/security issues.
- >=99% successful sessions in the measured pilot sample.
- No critical incorrect safety instructions.
- >=80% seeded error detection and <=5% false corrections on the fixed evaluation set.
- No forbidden dialect forms in approved reference items.
- Learner feedback indicates the practice flow is understandable and useful.
- Owner reviews the results and decides whether to proceed, revise or stop.

## Stop conditions

Pause the pilot immediately for a suspected data breach, exposed API key, cross-learner learning-data leak, repeated incorrect safety advice, or a provider/legal issue. The shared provider pool itself is intentional and must not be disabled by adding per-learner quotas as a workaround.
