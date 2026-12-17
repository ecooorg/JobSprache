# Pronunciation assessment: evaluation plan

Status: not enabled. No pronunciation score is currently shown to learners. A transcription match is not a validated pronunciation score, especially for Swiss German where spelling is not standardised.

## Why this is gated

The product target is spoken Churerdeutsch in technical workplace situations. A generic German pronunciation model can penalise valid regional pronunciation or mistake dialect grammar for errors. The existing Gemini conversation model, Suisse Speech transcription and browser speech synthesis have not yet been validated as pronunciation-assessment systems for Churerdeutsch.

## Required reference data

Use the 20 fixed items in app/data/voice-eval.json. For each item:
- obtain a native Churerdeutsch speaker recording with documented consent/licence;
- record the intended dialect form and acceptable regional variants;
- have a second reviewer confirm wording, phonology and technical terms;
- create a phoneme/word-level reference only where the reviewer can defend it;
- label uncertain variants as accepted rather than forcing a single spelling.

No learner recording may become a reference without separate explicit consent.

## Candidate methods

1. Native-speaker blinded rating: intelligibility, segmental accuracy, stress/prosody and dialect authenticity, each 1–5.
2. ASR comparison: use as a diagnostic signal only; do not convert word error rate directly into a pronunciation grade.
3. Phoneme-level scoring: evaluate only if a provider exposes a documented German/Swiss-German assessment model and its scoring validity can be checked against the reference recordings.
4. Human review of a stratified sample: compare automated scores with two independent native-speaker ratings and adjudicate disagreements.

## Acceptance before enabling scores

- At least 100 consented reference utterances across speakers and scenarios, not only synthetic/TTS audio.
- Inter-rater agreement reported and acceptable to the language reviewer.
- Correlation and error analysis against human ratings, including valid dialect variants and technical vocabulary.
- No systematic penalty for Churerdeutsch variants or a learner's regional accent.
- Privacy review, retention/deletion and provider processing terms approved.
- Clear UI wording that the score is an estimate, not a formal language certification.

Until all criteria are met, keep pronunciation scoring disabled. Continue to provide the existing conversation feedback and lesson repetition, which do not claim to measure pronunciation.
