# Setup: automatic deployment

`FOR_NAVIGATOR`: browser only, done once.

1. Open https://dash.cloudflare.com/profile/api-tokens and choose **Create Token**.
2. Use the template **Edit Cloudflare Workers**.
3. Under permissions choose **+ Add more**: `Account` / `D1` / `Edit`.
4. Under account resources select your account. Under zone resources select all zones of that account.
5. **Continue to summary**, **Create Token**, copy the token. Do not paste it into any chat.
6. Open https://github.com/ecooorg/JobSprache/settings/secrets/actions, choose **New repository secret**.
7. Name `CLOUDFLARE_API_TOKEN`, paste the token, **Add secret**.
8. Open the **Actions** tab, select **KI-JobSprache GR CI**, **Run workflow**.

Expected: structure/privacy/secret gates, app checks, live quality gate and deployment are green. The deployment smoke check verifies the commit and `/api/health`. Production URL: https://jobsprache-mvp.ecooorg.workers.dev

**Error `Token has no D1 access` (code 7403):** open https://dash.cloudflare.com/profile/api-tokens, choose **Edit** in the token menu, add `Account` / `D1` / `Edit`, check that your account is listed under account resources, and save. The token value stays the same, so the GitHub secret does not change. Then open the failed run in **Actions** and choose **Re-run failed jobs**.

If the deploy job fails after deployment, the smoke-check failure triggers an automatic rollback. The optional provider diagnostic step currently uses `continue-on-error`; inspect its warnings rather than assuming a provider-check failure would roll back the Worker.

## Private data repository and GitHub Pages

`FOR_NAVIGATOR`: done once.

1. GitHub → your account → Settings → Developer settings → Fine-grained tokens → **Generate new token**. Resource owner `ecooorg`, only repository `JobSprache-data`, permission Contents: **Read and write**. Do not paste the token into any chat.
2. https://github.com/ecooorg/JobSprache/settings/secrets/actions → **New repository secret**, name `JOBSPRACHE_DATA_TOKEN`. CI reads the importer sources with it; the nightly backup writes with it.
3. https://github.com/ecooorg/JobSprache/settings/pages → **Source: GitHub Actions**.

## Live dialogue

1. GitHub repository → Settings → Secrets and variables → Actions → New repository secret.
2. Configure any one or more of the ten slots: `GEMINI_API_KEY` and `GEMINI_API_KEY_1` … `GEMINI_API_KEY_9`. All learners and the Owner share every configured key; no slot is reserved for the Owner or assigned to a learner. Any one of the ten slots can be the only configured key.
3. `APP_PASSPHRASE`: your own password, at least 10 characters. You type it into the sign-in field of the app.
4. Actions → KI-JobSprache GR CI → Run workflow.

Learners (`FOR_NAVIGATOR`): sign in to the app with `APP_PASSPHRASE`, open **Admin**, type a first name and press **Add learner**. The app shows that learner's password once; give it to the learner. **New password** replaces a lost one and keeps the progress, **Block** stops a sign-in, **Progress** shows how the learner is doing. Only password hashes are stored, and they are not copied to GitHub: after restoring the database from backup, give every learner a new password.

After 60 wrong passwords in one minute from one network address, sign-in from that address is refused until the next minute. Right passwords do not count, so a class behind one address is not slowed down.

The shared pool is used by everyone regardless of which key answers a request. Ensure every project/key in the pool meets Google's current billing and service terms for users in Switzerland, the EEA or the UK. A key's billing status or quota is not isolated to one learner. Before learners start, the pool must be on the paid tier.

## Local development

From `app/`:

```sh
npm ci
npm run check
npm run test:e2e
```

CI uses Node 24 because `ts-fsrs@6.0.1` declares Node >=24. Live model checks require the shared Gemini secrets and are separate from the deterministic local test suite.

## Backups and logs

`FOR_CI`: `data-backup.yml` runs nightly. It copies every D1 table to `backup/` and the workflow logs to `logs/` in the private `ecooorg/JobSprache-data` (failed runs in full, successful runs as a summary). Recovery and the excluded tables are described in [AGENTS.md](../AGENTS.md).

The current state is in [NEXT.md](../NEXT.md).
