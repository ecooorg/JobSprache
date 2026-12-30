# Privacy and legal review checklist

**Responsibility: Owner-owned pre-use checklist.** This document is a technical fact sheet and checklist, not a legal opinion and does not establish FADP/GDPR compliance. The Owner is responsible for completing the legal/privacy review and all decisions with qualified Swiss advice before other people use the app. These items are not engineering tasks and do not block independent technical development.

## Current technical facts

- The app runs on Cloudflare Workers and uses Cloudflare D1.
- The current app stores learning progress and corrections in D1. The turn-by-turn flow sends the learner's spoken turn to Gemini for processing; the app does not persist raw audio or a full conversation transcript as a recording.
- Diagnostic events are stored in D1. The event logger is designed not to store IP addresses or learner IDs, but the actual event message content and retention should be audited before a pilot.
- To limit password guessing, D1 holds a shortened keyed hash of the network address with a counter per minute. Rows older than five minutes are deleted at later sign-ins; the table is not backed up.
- The experimental streaming path (disabled by default) issues a 60-second single-use WebSocket ticket. Only a SHA-256 hash and expiry are stored in D1; the passphrase and Gemini API key are not stored in the ticket table. Live audio is forwarded to Gemini and not recorded by JobSprache; post-session transcripts are used in memory for feedback, while only corrections/progress are persisted.
- Provider credentials are one shared pool for the Owner and all learners. There are no per-learner key assignments, provider quotas or budget partitions, including for future paid keys. Learning records remain separate by learner. Each learner is stored with a name chosen by the Owner and a password hash; the Owner sees every learner's progress and collected mistakes in the app, so the learner notice must say so.
- Learners are adults aged 20 to 60 from several countries; the paid Gemini tier is taken before they start (Owner, 2026-12-24). The terms depend on where a learner is, not on citizenship.
- The nightly backup copies learner names, progress and mistakes into the private GitHub repository and never removes earlier copies. Deleting learning data in the app does not remove it from those copies; the learner notice must say so.
- Browser translation can send the page text, including a learner's mistakes, to the browser vendor.
- The current Worker and D1 deployment must not be described as Swiss-hosted without evidence of actual data-location settings and provider processing locations.

## Data-location finding

Cloudflare's current D1 documentation lists jurisdiction restrictions for the EU, US and FedRAMP, but not Switzerland. A western-Europe location hint is not a guarantee of Swiss storage. A Switzerland-specific Cloudflare Regional Services option controls where HTTPS traffic is decrypted/served; it does not by itself move D1 storage or third-party model processing into Switzerland.

**Actual JobSprache database inspection (17 December 2026):** the production D1 database `jobsprache-db` reports primary region `WEUR` (Western Europe), `jurisdiction: null`, and read replication disabled; the query was served by `WEUR` / `AMS`. This is Western European placement, not Swiss data residency and not a contractual jurisdiction restriction. The Wrangler file does not declare a D1 jurisdiction. Do not describe the current deployment as Swiss-hosted.

Before making a Swiss-hosting claim:
1. Inspect the actual D1 database jurisdiction and primary location in the Cloudflare dashboard/API.
2. Inventory Worker execution/logging, D1 primary/replicas, backups, analytics, and every AI/speech provider's processing and retention locations.
3. Decide whether EU processing with suitable safeguards is acceptable, or whether D1 must be migrated to a provider/region that contractually guarantees Swiss storage.
4. If changing D1 location, plan a tested migration and rollback; D1 jurisdiction cannot simply be changed on an existing database.

## Owner-owned legal and privacy decisions

- Identify the data controller and publish a contact address.
- Define the exact purpose and lawful basis for learner accounts, progress, corrections, speech input and diagnostics.
- Give learners clear notice before collecting data: what is sent to which providers, purposes, locations, retention, deletion, and their rights.
- Only adults are planned; decide how this is assured.
- Review whether a data protection impact assessment is required based on scale, sensitivity, new technology and risk.
- Sign and review data-processing agreements with Cloudflare, Google and any chosen speech provider; review sub-processors, transfer mechanisms, security controls, breach notice, deletion, and model-training terms.
- Verify the exact Google Gemini service and region used by the current API keys. Do not assume that a Google Cloud EU region or paid tier automatically applies to Google AI Studio API-key traffic.
- Review Suisse Speech's actual contract, data locations, retention and subprocessors before sending learner audio. Vendor marketing statements are not a substitute for a signed agreement.
- If OpenAI Realtime is selected, verify its regional processing/data-residency options, retention and applicable DPA for the exact API product.
- Define retention periods for learner progress, diagnostic events, learner accounts, and any future transcripts/audio. Implement and test deletion for every store and processor.
- Document the shared provider pool and shared billing model to learners/Owner. No per-learner cost attribution or quota is promised.
- Define incident response, access review, credential rotation, backup deletion and breach-notification procedures.
- The repository is public and its Git history still holds the textbook and glossary files that are now private (`NEXT.md`, known risks). Check the rights to them; removing them means rewriting the history, which needs the Owner's decision.

## Owner checklist to complete before external use

- [ ] Swiss privacy/legal review completed and signed off by the Owner.
- [ ] Provider DPAs and cross-border transfer mechanisms reviewed.
- [ ] D1 and model processing locations documented and acceptable.
- [ ] Privacy notice and learner consent flow published.
- [ ] Retention schedule and deletion test completed.
- [ ] Adult-only participation assured.
- [ ] Security review of learner passwords, shared credentials, logs and admin diagnostics completed.
- [ ] Pilot data collection and opt-out procedure documented.

## Primary references (checked 17 December 2026)

- Swiss Federal Act on Data Protection, especially Arts. 6–9, 16–19 and 22–24: https://www.fedlex.admin.ch/eli/cc/2022/491/en
- FDPIC guidance on outsourcing: https://www.edoeb.admin.ch/en/outsourcing-of-data-processing
- Cloudflare D1 data location and jurisdiction: https://developers.cloudflare.com/d1/configuration/data-location/ and https://developers.cloudflare.com/d1/cli-commands/
- Cloudflare regional support: https://developers.cloudflare.com/data-localization/region-support/
- Gemini Live API regions and model: https://docs.cloud.google.com/gemini/platform/models/gemini/3-8-live
- Suisse Speech data and voice agent documentation: https://suisse-speech.ch/docs/
