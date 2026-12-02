# Implementation status: identity and legal documents

## Completed in this phase
- Supabase Auth client screens for email/password registration and login, email confirmation redirects, logout, password reset and magic-link requests. Email verification remains enforced by Supabase. The existing workspace and participation screens require a session.
- Database-backed consent publication, immutable published consent versions, withdrawal events and re-consent on newer versions. A separate platform-admin capability controls global publication; users cannot promote themselves.
- Platform-admin legal settings screen publishes versioned consent, privacy policies and terms. Public readers can view published privacy/terms. Publishing writes an admin audit record.
- Configurable Vite base path, router basename, links and Apache rewrite preparation for a future `/photo/` deployment.

## Exact files changed in this phase
- `src/components/auth/AuthForm.tsx`, `src/pages/AccountPage.tsx`, `src/pages/LegalAdminPage.tsx`, `src/pages/LegalPage.tsx`, `src/pages/WorkspacePage.tsx`, `src/pages/ManagePage.tsx`, `src/App.tsx`, `src/utils/id.ts`.
- `supabase/migrations/20261202182108_hi_legal_admin.sql`, `tests/legal-db.test.ts`.
- `vite.config.ts`, `public/.htaccess`, `index.html`, `.env.example`, and this file.
- Earlier uncommitted work also adds the Supabase account, organization/survey/consent code, migrations and tests listed in the repository.

## Database changes applied to Historical Image development project
Migration `20261202182108_hi_legal_admin`: tables `hi_platform_admins`, `hi_legal_documents`, `hi_admin_audit`; RLS policies; functions `hi_is_platform_admin()` and `hi_publish_legal(text,text,text,text)`; consent admin read policy. Existing `hi_consent_versions`/`hi_consent_events` remain in use. No real legal text or admin user was inserted. Supabase Auth site URL points to the Vercel site with account callback allowlists for the Vercel URL and future HTTPS `/photo/account` path.

## Verification and known blockers
- Embedded PostgreSQL tests verify publication authorization and re-consent; a rolled-back remote synthetic test verified unauthorized denial, consent recording and audit. Build passes with a bundle-size warning. A `/photo/` build points assets at `/photo/`; actual cPanel hosting has not been verified.
- Authentication email delivery and browser end-to-end flows have not been verified. Supabase's default mail delivery is limited; configure a production SMTP provider. The first platform administrator must be explicitly provisioned by a trusted operator after they register (see below). No published consent means participation remains blocked until an administrator publishes text; this is deliberate fail-closed behavior, not a claim of legal readiness.
- The legacy survey and old admin remain browser-local and insecure. They are not connected to the new server-backed survey. Do not use them to collect real data.
- Still missing: production role management/invitations, full profile and eligibility, multi-question survey lifecycle/scheduling, photo uploads/versioning/scanning, actual AI providers and validation, anti-fraud, payment provider integration and reconciliation, complete audit coverage, privacy deletion workflows, analytics, API safeguards, external security assessment and operational controls. The `xlsx` dependency has known high-severity issues. Do not represent the app as production-ready.

## Bootstrap a platform administrator
After an intended administrator has signed up and verified their email, a trusted database operator can use the Supabase SQL editor to insert the existing Auth user ID into `public.hi_platform_admins`. Do not grant this role to all organization owners or allow users to self-provision. Do not store credentials in the repository. The admin can then publish reviewed documents at `/settings/legal`.

## Future cPanel deployment
Build with `VITE_BASE_PATH=/photo/` and the public Supabase variables, upload the contents of `dist/` (including `.htaccess`) to the `/photo` document root, and verify Apache rewrite and TLS. Maintain allowlisted HTTPS Auth redirects. This build option is not an admin-controlled live domain setting; that remains unimplemented. Do not change the apex domain's existing site or DNS until cutover is approved.
