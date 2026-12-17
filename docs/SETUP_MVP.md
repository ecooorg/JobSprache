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

Expected: all three jobs are green, and `/api/health` on https://jobsprache-mvp.ecooorg.workers.dev shows version `0.7.3` or later with `"ok":true`.

**Error `Token has no D1 access` (code 7403):** open https://dash.cloudflare.com/profile/api-tokens, choose **Edit** in the token menu, add `Account` / `D1` / `Edit`, check that your account is listed under account resources, and save. The token value stays the same, so the GitHub secret does not change. Then open the failed run in **Actions** and choose **Re-run failed jobs**.

If the deploy job fails for another reason, open its log. A failed check after deployment rolls back to the previous version automatically.

## Later (paid stage)
Secrets are entered only in Cloudflare (Worker, **Settings**, **Variables and Secrets**): `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `APP_PASSPHRASE`, `DIAG_KEY`. There are no application-level or per-learner API quotas. Provider billing controls, if used, are global and apply to the entire shared pool. Live mode starts when at least one shared Gemini key and `APP_PASSPHRASE` are configured.

## Live dialogue (`FOR_NAVIGATOR`)

1. GitHub repository → Settings → Secrets and variables → Actions → New repository secret.
2. Configure any one or more of the ten slots: `GEMINI_API_KEY` and `GEMINI_API_KEY_1` … `GEMINI_API_KEY_9`. All ten learner profiles and the Owner share every configured key; no slot is reserved for the Owner or assigned to a learner. Any one of the ten slots can be the only configured key.
3. `APP_PASSPHRASE`: your own password, at least 10 characters. You type it on the Practice page.
4. Actions → KI-JobSprache GR CI → Run workflow.

Learner codes: open `/learners.html`, enter your passphrase, and issue up to ten learner access codes. Codes identify learning profiles only; they do not select or reserve a Gemini key.

The shared pool is used by everyone regardless of which key answers a request. Ensure every project/key in the pool meets Google's current billing and service terms for users in Switzerland, the EEA or the UK. A key's billing status or quota is not isolated to one learner.
