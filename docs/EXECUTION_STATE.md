# Execution state

- **Status:** `IN_PROGRESS`
- **Deployed:** 0.7.12 (CI run `51647083175`: all jobs PASS, median live turn 1,034 ms, slowest 4,128 ms). 0.7.13 adds the log archive and the documentation cleanup (CI_PENDING).
- **Addresses:** https://ecooorg.github.io/JobSprache/ and https://jobsprache-mvp.ecooorg.workers.dev (Worker `jobsprache-mvp`, D1 `jobsprache-db` in WEUR).
- **Data:** nightly database backup and log archive in the private `ecooorg/JobSprache-data`; D1 restore rehearsed 2026-12-24 (run `51646681674`).
- **Voice:** turn-by-turn Gemini. Streaming stays disabled (`STREAMING_VOICE_ENABLED=false`).
- **Waiting for the Owner:** voice check of the new interface on the tablet (NOT_RUN).
- **Next:** streaming voice after that check, then latency, learner levels, reminders.
- **Monitor:** `monitor.yml` runs from its GitHub schedule and from a daily dispatch by the `ecooorg-scheduler` worker.

Open work is listed in [PLAN](PLAN.md); history is in [CHANGELOG](../CHANGELOG.md).
