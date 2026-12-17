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

Expected: structure/privacy/secret gates, app checks, live quality gate and deployment are green. The deployment smoke check verifies the commit and `/api/health`. Current deployed application version: `0.7.6`. Production URL: https://jobsprache-mvp.ecooorg.workers.dev

**Error `Token has no D1 access` (code 7403):** open https://dash.cloudflare.com/profile/api-tokens, choose **Edit** in the token menu, add `Account` / `D1` / `Edit`, check that your account is listed under account resources, and save. The token value stays the same, so the GitHub secret does not change. Then open the failed run in **Actions** and choose **Re-run failed jobs**.

If the deploy job fails after deployment, the smoke-check failure triggers an automatic rollback. The optional provider diagnostic step currently uses `continue-on-error`; inspect its warnings rather than assuming a provider-check failure would roll back the Worker.

## Live dialogue

1. GitHub repository → Settings → Secrets and variables → Actions → New repository secret.
2. Configure any one or more of the ten slots: `GEMINI_API_KEY` and `GEMINI_API_KEY_1` … `GEMINI_API_KEY_9`. All ten learner profiles and the Owner share every configured key; no slot is reserved for the Owner or assigned to a learner. Any one of the ten slots can be the only configured key.
3. `APP_PASSPHRASE`: your own password, at least 10 characters. You type it on the Practice page.
4. Actions → KI-JobSprache GR CI → Run workflow.

Learner codes: open `/learners.html`, enter your passphrase, and issue up to ten learner access codes. Codes identify learning profiles only; they do not select or reserve a Gemini key.

The shared pool is used by everyone regardless of which key answers a request. Ensure every project/key in the pool meets Google's current billing and service terms for users in Switzerland, the EEA or the UK. A key's billing status or quota is not isolated to one learner. The current production smoke log exercised the nine numbered slots; it did not show the base `GEMINI_API_KEY` slot, so check the configured secrets in GitHub before assuming all ten are active.

## Local development

From `app/`:

```sh
npm ci
npm run check
npm run test:e2e
```

CI uses Node 24 because `ts-fsrs@6.0.1` declares Node >=24. Live model checks require the shared Gemini secrets and are separate from the deterministic local test suite.

## Current operational limits

- `STREAMING_VOICE_ENABLED=false` in production; the turn-by-turn path remains active.
- The D1 primary is in Western Europe (WEUR), not Swiss-hosted.
- The 0.7.6 live smoke completed six turns. Correct median total turn time: 1,578 ms; slowest: 2,635 ms. The previous script reported the upper-middle observation as the median; this is fixed in the 0.7.7 candidate. The <1,000 ms target applies to first-audio latency, not total-turn round-trip time. The current six-turn total-time sample does not determine whether the first-audio target is met.
- The Owner is solely responsible for legal/privacy, native-speaker, licensing, participant and pilot-readiness decisions before external use; these are Owner prerequisites, not engineering tasks. Technical work continues independently.

See `EXECUTION_STATE.md` and `AUDIT_REPORT.md` for the verified status.