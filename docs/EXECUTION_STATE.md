# Execution state

- **Status:** `IN_PROGRESS`
- **Deployed:** 0.8.0 (CI run `51656704876`: all jobs PASS; quality gate 100% detected, 0% false alarms): English-only interface and explanations, learner passwords with an Owner progress view, one key-pool path.
- **Addresses:** https://ecooorg.github.io/JobSprache/ and https://jobsprache-mvp.ecooorg.workers.dev (Worker `jobsprache-mvp`, D1 `jobsprache-db` in WEUR).
- **Data:** nightly database backup and log archive in the private `ecooorg/JobSprache-data`; D1 restore rehearsed 2026-12-24 (run `51646681674`).
- **Voice:** turn-by-turn Gemini. Streaming stays disabled (`STREAMING_VOICE_ENABLED=false`): no Live model is available on the project keys.
- **Waiting for the Owner:** voice check of the new interface on the tablet (NOT_RUN).
- **Next:** load test with 10 learners, response speed, accessibility; then learner levels and reminders.
- **Monitor:** `monitor.yml` runs from its GitHub schedule and from a daily dispatch by the `ecooorg-scheduler` worker.

Open work is listed in [PLAN](PLAN.md); history is in Git commits.
