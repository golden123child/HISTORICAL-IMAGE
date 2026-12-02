# Historical Image platform: audit, architecture and roadmap

Audit baseline: existing local working tree, 2026-11-23. This is an engineering assessment, not a legal, penetration-test or model-validation certification. The currently deployed app is a frontend-only prototype. Do not collect real sensitive data until the release gates below pass.

## Code audit

### Strengths
- React/TypeScript + Vite, responsive red/white Fieldwork Africa visual system; focused survey and management screens.
- IndexedDB drafts, image compression, CSV import/export, participant-link scaffolding, and an existing human review flow provide useful UX prototypes.
- Supabase project `bjamjtdpiygnoqostcfw` is active; email authentication and refresh rotation are enabled.

### Critical risks and broken assumptions
1. **No real access control:** `src/types.ts` ships an admin password in the browser bundle; `src/context/AppContext.tsx` stores an unlocked flag in sessionStorage. Anyone can bypass it. Admin authorization must be server-enforced. Existing review/close controls are local only.
2. **No shared backend or submission:** `src/utils/storage.ts` saves to each browser's IndexedDB; the admin cannot see someone else's draft or uploaded images. A fresh device starts a different record. `SurveyPage.tsx` accepts any nonempty token and creates a record, including when a link is locally closed. Links cannot prove eligibility or revocation.
3. **Link privacy:** `src/utils/id.ts` puts base64-encoded name, phone and contact details into query strings. This is encoding, not encryption; URLs may leak through browser history, logs, copying and referrers. Revoke/replace links before real use.
4. **Consent is inadequate:** current consent checkboxes live within the survey and are editable local fields; there is no entry gate, immutable versioned history, withdrawal process, trusted timestamp/IP or enforceable data lifecycle. Copy requires legal approval, especially for biometrics, AI training and minors.
5. **Data and upload security:** PII and base64 photos stored unencrypted in local browser records; client-only file extension/MIME validation, no content inspection, scanning, retention, secure server-side authorization, original preservation, or access audit. Images are recompressed and originals discarded.
6. **Incorrect concurrency:** `SurveyPage.tsx` performs independent async whole-record writes with stale closures (e.g., image change and activity update); uploads/edits can overwrite each other. `nextParticipantNumber()` is a non-atomic read/write and can duplicate IDs across tabs. IndexedDB uses whole-record writes with large data URLs, and `getAllParticipants` eagerly loads all images.
7. **CSV injection:** `src/utils/csv.ts` escapes CSV syntax but not spreadsheet formulas beginning `=`, `+`, `-`, `@` (including leading whitespace/control characters); untrusted content can execute formulas when opened. Imported xlsx dependency also requires security review and file-size limits.
8. **Untrusted input:** URL seed is unsigned; its `pid` and profile values are accepted without server validation. Client-only status, review and audit events can be altered. Demo controls are visible to participants. Error handlers may expose stack traces to end users.
9. **Accessibility/UX:** consent is not a prerequisite, upload errors use blocking alerts, some controls rely on visual styling/status only, save/error feedback is limited, and there is no assisted/resumable cloud workflow or internationalization. Accessibility has not been formally tested.
10. **Delivery/quality:** no automated tests, CI, migrations, server-side API, monitoring, backups, incident response, verified consent/legal text, payments, identity, ML, virus scanning, quotas, analytics or multi-tenancy. Client assets include a large XLSX bundle; 16 data-URL photos per record inflate memory/storage. Vite build warns of a large JS chunk.

### Database and connected project assessment
- Source app has no server database. Supabase inspection found 21 historical BOET migrations, an existing `boet_backup_20261106` schema, and no base tables or functions in `public` at inspection time; it is **not an empty project**. No destructive reset, existing schema changes, project rename, or shared Auth changes are justified by this audit.
- Auth site URL points at a BOET Vercel deployment, with BOET-specific redirect allowlist; email confirmation enabled, anonymous auth disabled, SMTP unset, password minimum 6. Existing users/configuration may belong to another application. Reusing the project is convenient for development but does **not** isolate identities/configuration: use a dedicated production project, or explicitly approve shared-identity tenancy and audit all RLS, redirects, Auth triggers and backups first.
- The following implementation is additive and prefixed `hi_`, and deliberately does not modify BOET schemas or Auth settings. Any actual deployment must first verify current objects, migration history and permissions. SQL tests must execute under actual authenticated and anonymous JWT roles, not only database-owner access.

## Gap analysis: current → target
| Area | Current | Target / release evidence |
|---|---|---|
| Identity / tenancy | client password, local session | Supabase Auth, MFA for staff, least-privilege membership, RLS tested cross-tenant |
| Consent | editable booleans | immutable published versions and server-time events; current agreement checked before every protected operation; withdrawal/retention workflow |
| Profiles | partial local fields | authenticated private profile, selective access, custom-field definitions, verification and explicit completion policy |
| Collection | hardcoded form/local data URLs | versioned survey schema, secure resumable uploads/quarantine/scanning, private originals and audit trails |
| Workflow / quotas | local review status | atomic server transitions, idempotency, versioned drafts, transactionally reserved quotas |
| Rewards | none | payment-provider tokens, ledger, approvals, idempotent disbursement, webhook verification and reconciliation |
| AI / fraud | none | consented asynchronous worker pipeline, documented models, versioned evidence, manual review/fairness and appeals; no guaranteed synthetic-image or identity verdict |
| Operations | static frontend | observability, backups/restore, security headers, CI, staged rollout, DPA/retention controls and incident response |
| Distribution | Vercel SPA | build once; deploy static files on cPanel Apache with HTTPS and SPA rewrite; Supabase/worker services stay external |

## 1. System architecture
Browser SPA → Supabase Auth and RLS-protected Postgres → scoped Edge Functions/API for sensitive transitions → private object storage/quarantine → durable job queue and separately hosted AI/scanning workers → notifications/payment provider adapters. Organization identity and permissions enforced at every request and object path. Separate staging and production, with backups, dashboards, secret manager and incident controls. Never put service-role or provider keys in the browser.

## 2. Database architecture / 13. New tables
Versioned migrations; UUID PKs, org ID on all organization-owned rows, compound tenant FKs, constraints, indexes, RLS, and transaction boundaries. Target tables: `organizations`, `organization_members`, `participant_profiles`, `profile_field_definitions`, `consent_versions`, `consent_events`, `campaigns`, `surveys`, `survey_versions`, `questions`, `survey_rules`, `quotas`, `quota_reservations`, `invitations`, `submissions`, `submission_versions`, `answers`, `uploads`, `asset_variants`, `validation_jobs`, `validation_results`, `reviews`, `reward_options`, `payout_destinations` (tokenized only), `payments`, `payment_events`, `ledger_entries`, `reconciliation_runs`, `notifications`, `audit_events`, `risk_signals`, `trust_score_events`, `webhooks`, `webhook_deliveries`, `templates`, `referrals` and `settings`. Implement incrementally; avoid collecting unsupported fields. First slice uses `hi_consent_versions`, `hi_consent_events`, `hi_profiles`, not all target tables.

## 3. Workflow architecture
Survey draft → scheduled/active ↔ paused → closed → archived; only authorized server transition functions may change state. Submission draft → submitted → validation → human review or policy-approved automatic review → approved/rejected/returned; immutable version history and optimistic concurrency. Verify status, consent and quota in the same transaction that submits. Use reserved quota capacity, expiry and row locks to prevent oversubscription; daily/regional/demographic dimensions require explicit eligibility semantics. Scheduling is server-side, not client clock.

## 4. Consent architecture
Published immutable consent version includes exact text, purpose, controller, retention, recipients and effective period. Require explicit accept/decline before protected collection; append-only server timestamps and authenticated identity, version, event type; enforce latest accepted version on API writes. Withdraw appends an event, blocks future processing, queues deletion/export according to legal retention exceptions and notifies processors. Do not equate lack of consent with consent; separate optional biometric/model-training permissions. Trusted IP/device metadata requires a server endpoint with vetted proxy handling, data minimization and retention; never trust arbitrary browser headers. This first slice intentionally does not claim IP/device collection, survey gating or legal compliance.

## 5. Reward engine architecture
Define per-survey allowed rewards, amounts/currency/eligibility; collect only required fields via PCI/provider-hosted tokenization. Separate immutable double-entry ledger from payout state (`pending`, `under_review`, `approved`, `scheduled`, `paid`, `failed`, `rejected`). Independent authorization and two-person approval for bulk payout; idempotency keys, signed provider webhooks, retries, reconciliation, corrections and finance audit. No payout marked paid without provider confirmation.

## 6–7. AI validation & enhancement
Private originals → quarantined scan → quality metadata → optional enhancement worker → versioned derivative + provenance/report → independent validation rules → evidence and review. Each job has model/version, thresholds, confidence, cost, retries, trace and consent checks; retain originals. Never invent lost detail or claim 720p quality from insufficient source. AI-generated/fake/identity detection is probabilistic, can be biased and must not be sole irreversible decision. Biometric matching and restoration require purpose-specific opt-in, vendor/DPA review, demographic evaluation, redress, and human oversight. Rule builder compiles an allowlisted typed policy, not arbitrary code. Camera guidance runs with explicit permission and no upload until user action; video/audio analysis is opt-in.

## 8. Fraud & trust architecture
Record privacy-minimized, independently explainable signals (rate limits, duplicate file hashes, device reuse with consent, verified payout reuse, provider-reported network risk). Avoid fingerprinting without legal basis. Calibrate, monitor disparate impact, disclose, and allow appeal; human review for high-impact outcomes. Scores are advisory, never a proxy for identity or a guarantee of fraud.

## 9. Admin architecture
Tenant-scoped organization settings, campaign/survey editor, participant and consent lookup, review inbox, payment queue, exports, rules, risk and analytics. Enforce roles server-side: owner, admin, researcher, reviewer, finance, support; sensitive payout/export permissions and mandatory staff MFA. Audit reads/exports as well as mutations. Search/filter uses indexed server pagination.

## 10. API architecture
Supabase Auth for sessions; direct RLS access only to narrowly scoped resources. Edge Functions for invitation redemption, submissions/quotas, controlled downloads, consent metadata, payment/notification webhooks, and admin operations. Validate JWT, audience, org membership, payload schemas, idempotency and state transitions server-side; rate-limit by network/user; signed webhook verification and replay protection. Publish versioned OpenAPI contract and backwards compatibility policy before external API.

## 11–12. File and component plan
- Existing to migrate: `src/App.tsx`, `src/context/AppContext.tsx`, `src/pages/SurveyPage.tsx`, `src/pages/ManagePage.tsx`, `src/components/survey/ParticipantSurveyForm.tsx`, `src/components/admin/AdminPasswordModal.tsx`, `src/types.ts`, `src/utils/{id,storage,records,image,csv}.ts`, `src/main.tsx`, `src/index.css`, `package.json`, `README.md`.
- New: `src/lib/supabase.ts`, authentication/session and permission components, account/consent/profile screens, `ConsentGate`, `SurveyBuilder`, `QuotaEditor`, `ReviewInbox`, `AssetUploader`, `RulesBuilder`, `PaymentQueue`, `AnalyticsDashboard`, `AuditLog`, server API/worker adapters, `supabase/migrations/`, SQL/RLS and browser tests, deployment files. Names may evolve as modules are implemented.

## Prioritized roadmap & production rollout
**P0 – containment:** flag prototype; stop using shared links for real PII; replace client password, URL PII and anonymous token fallback; add automated tests and observability; verify legal basis/privacy notice. No production use before P0/P1 gates.
**P1 – identity & consent:** isolated environment, tenant model/RLS and staff MFA; published version/append-only consent with current-version enforcement, withdrawal and deletion; profile and verified participant identity; positive and negative two-tenant tests. First slice begins with authenticated profile/consent primitives, not a full platform.
**P2 – actual collection:** versioned surveys and authenticated/secure invitation access, private originals and malware scanning, transactional quotas, durable drafts, review, safe CSV, audit and controlled migration of legacy local data. Cross-device E2E tests.
**P3 – payouts:** provider selection and contracts, tokenized destinations, audited ledger, approval controls, idempotent provider integration and reconciliation; sandbox and finance signoff.
**P4 – AI/fraud:** consent, vendors and processors, safe asynchronous pipelines, model benchmarks/fairness, human review, appeals and monitoring. Enable feature-by-feature.
**P5 – growth and intelligence:** communications, analytics, API/webhooks, multilingual/PWA, marketplace and gamification after security and consent tests pass. Investor demonstration must accurately label unsupported features.
**Release gates:** privacy/legal review and DPIA, secrets review, RLS/tenant isolation tests, threat model and external penetration test, accessibility audit, backup/restore rehearsal, load and abuse testing, provider reconciliation tests, consent withdrawal tests, incident/retention runbooks, staged canary and rollback. Production rollout requires separate production Supabase project and verified cPanel HTTPS/domain/CORS/redirect configuration.

## 14–15. Deployment and environment
- Local: Node supported by Vite, `npm ci`, `npm run build`; frontend exposes only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (public identifiers, protected by RLS). Never expose database password, service-role key, payment or AI keys via `VITE_`.
- cPanel shared hosting: upload build output `dist/` and `.htaccess` to the chosen document root; Apache `mod_rewrite` must serve `index.html` for SPA paths but not intercept actual files/assets. Enable HTTPS, verify TLS/domain, configure Auth redirect URLs after domain is known, test deep routes and rollback. Build-time public environment values require rebuilding on change. Server-side Edge Functions and workers remain on their own infrastructure, not cPanel static PHP hosting. cPanel host capability/security headers must be verified.
- Server-only, staged services as applicable: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, payment API/webhook secrets, email/SMS/WhatsApp provider secrets, AI provider key, scanner endpoint, app origin and observability credentials. Provision via secret manager; no committed values. Do not store the placeholder database password supplied by the user.

## Implementation status and verification
- Added an isolated account route with Supabase password sign-in, versioned consent choices/history/withdrawal and a consent-gated editable participant profile. Email is taken from the authenticated account. No registration flow, account verification, trusted IP/device evidence, withdrawal deletion or survey integration yet. The legacy survey does not enforce this consent; this is a blocker, not a production consent system.
- Applied additive migration `20261202175644_hi_account_consent` to the selected development project. The three new tables have RLS; ordinary users cannot insert or modify consent events directly, and profile writes require their latest current agreement. No consent version was published. Shared BOET authentication settings were not changed.
- Ran a rolled-back synthetic SQL test: no profile write before consent, no direct event insertion, own profile write after agreement, no cross-user reads, and no profile update after withdrawal. Verified anonymous table/function privileges are denied and RLS is enabled. These checks do not replace JWT/API E2E, concurrency, multi-tenant or independent security testing.
- CSV output now neutralizes formula-like cells; automated unit checks cover escaping and formula prefixes. `npm audit --omit=dev` reports one high-severity vulnerability in legacy `xlsx` (prototype pollution and ReDoS); remove/replace it before handling untrusted imports. Build still warns about the large JS bundle.
- cPanel Apache SPA fallback and limited response headers are included in `public/.htaccess` and copied by Vite. Verify with the host; these headers alone do not make the prototype secure.


## Subsequent survey foundation
- A later inspection of the specified Supabase development project returned an empty migration history and no previously observed `hi_` tables or BOET backup schema. The cause is unknown. The attempted additive survey migration failed because the account consent function was absent and was rolled back. No recovery or reapplication was attempted. Do not assume the old remote data still exists; investigate before making further remote changes.
- The repository now contains a second additive migration and `/workspace` and `/participate/:id` pages. It implements organization membership-scoped survey management, a single text question, owner transitions (draft/active/paused/closed/archived), cloud drafts, consent checks and quota-enforced final submission. The survey UUID is a bearer capability for authenticated, consented users; only organization members can list surveys. Any authenticated account can currently create an organization; roles/invitations are not yet manageable.
- Both migrations pass embedded-PostgreSQL tests with synthetic users for consent, cross-tenant isolation, status authorization, draft/submission behavior and quota auto-close. This is not a network/API E2E, concurrent load test, or production security assessment. Existing live survey remains a separate browser-local prototype and bypasses this new consent gate.
- Current blockers include migration recovery and an isolated development project, reviewed consent publication, account onboarding, true organization access governance, resilient versioning, access audit, secure media pipeline, legal/withdrawal handling, payments and ML integrations, and replacement of vulnerable XLSX. Do not deploy or collect real data.


## Database setup after owner confirmation
The owner confirmed that the specified development project was intentionally cleared for this application. The two additive migrations were applied successfully and the project was renamed Historical Image. Seven new tables have RLS enabled. A rolled-back synthetic remote test checked consent gating, organization isolation, unauthorized status changes, submission visibility and quota auto-close. No test records or consent version were retained. Auth still has the prior BOET site URL and allowlist, confirmation email is required, and signup is not offered in the app; configure the final domain and email delivery before enabling onboarding. This is still a development foundation, not a production-ready platform.
