# Execution state

- **Status:** `IN_PROGRESS`
- **Version:** 0.1.2
- **Updated:** 2026-12-17
- **Done:** stage 0 and stage 1 code (see `CHANGELOG.md`).
- **Production:** `https://jobsprache-mvp.ecooorg.workers.dev` still runs 0.1.1 until the first automatic deployment.
- **Blocker:** repository secret `CLOUDFLARE_API_TOKEN` is missing (`SETUP_MVP.md`).
- **Next action:** after the token is added, run the CI workflow and verify the deployment, then start stage 2 (record format and import of the glossaries into `app/data/`).
