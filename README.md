# Fieldwork Africa — Historical Image Collection Survey (Frontend Prototype)

Frontend-only prototype for the Fieldwork Africa Historical Image Collection Survey. It demonstrates participant survey collection, draft saving, administrative review, link management, and export workflows in a browser-based environment.

> **Prototype only:** No backend, no Supabase, no external database, no real authentication service, and no cross-device synchronization. Data is stored locally in the browser (IndexedDB/local browser storage).

## Stack

- React + TypeScript
- Vite
- Tailwind CSS
- React Router
- SheetJS (`xlsx`) for CSV/Excel-compatible import parsing

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Routes

- `/manage` — Management utility (administrative password protected)
- `/survey/:token` — Participant survey link (no participant login/registration)

## Prototype workflow

### Management (`/manage`)
- Unlock administrative access with the configured prototype password.
- Generate one participant link or bulk links.
- Import participants from CSV/XLSX.
- Search/filter participant records.
- Copy IDs/links, close/reopen links.
- Export participant registry, survey data, and image metadata as CSV.
- Create demo records (new, incomplete, complete).

### Participant survey (`/survey/:token`)
- Consent confirmation.
- Participant information (age group, gender, region, country, preferred contact, contact value).
- Neutral photographs (min 2, max 4).
- Head poses (min 2, max 4).
- Historical photographs (min 5, max 16) with metadata.
- Save Draft (browser-local persistence).
- Review and quality checklist.

### Administrative review
- Unlock admin access from the survey or management page.
- Review quality checks and activity history.
- Request corrections (participant can edit when reopened).
- Approve & lock submission.
- Reopen for team-only or participant editing.
- Close/reopen participant link.
- Mark approved submission as forwarded.

## Data/storage notes

- Participant records and images are stored in browser IndexedDB for prototype demonstration.
- Images are compressed client-side before storage where possible.
- Clearing browser storage/resetting prototype data removes local records.
- This prototype is not suitable for production data collection as-is.

## Deployment

Configured for Vercel static SPA deployment (`vercel.json` rewrite to `index.html`).

## Platform foundation (development only)

The audit and phased target architecture are in `docs/PLATFORM_AUDIT_AND_ROADMAP.md`. `/account` is a separate early Supabase account/profile and versioned-consent foundation. It does **not** connect or secure the legacy `/survey` or `/manage` screens. Existing survey links, photos and admin access remain browser-local and insecure for real collection. Do not enter real sensitive data.

Copy `.env.example` to `.env.local`, fill in the project's **publishable** key, and restart Vite. Both additive account and survey migrations have been applied to the specified development project after the owner confirmed it was cleared for Historical Image. It intentionally publishes no consent text: an approved consent version must be provided before account profile collection works. Publishing text is not the same as legal compliance. Auth uses the configured Historical Image development project; trusted IP/device evidence, full survey-wide enforcement, retention/deletion, profile verification and complete tenant isolation are not implemented. See the audit for production blockers and the SQL RLS regression test in `supabase/tests/` for isolated test environments.

### Future cPanel deployment

Run `npm ci && npm run build` with public build-time variables configured. Copy the contents of `dist/`, including its `.htaccess`, into the domain's Apache document root. Enable HTTPS and Apache `mod_rewrite`, and verify deep links such as `/account`. Do not place server secrets in `VITE_` variables. Configure Supabase Auth redirect allowlists after the new domain is known, taking care not to break the existing BOET application. Backend services and AI workers must run outside the static cPanel document root. Do not treat this as a production security sign-off.


### Organization survey workspace (development)

`/workspace` adds organization creation and a single-text-question survey builder. Organization members can create drafts and transition survey status; participants sign in and consent before opening `/participate/:id`, saving a draft or submitting. The server serializes final submissions against a maximum-participant limit and closes the survey at capacity. These screens are separate from the old browser-local photo survey. Organization creation is currently open to all authenticated users of the shared development project. There is no team invitation UI, photo collection, payments, AI, multidimensional quotas, or production-ready audit log. Survey UUIDs act as bearer links: anyone with the URL and an authenticated account with current consent can participate. Treat links accordingly.

Both migrations (`20261202175644_hi_account_consent.sql`, `20261202175713_hi_surveys.sql`) must be applied in order to a dedicated development database. They were tested locally with an embedded PostgreSQL engine using synthetic users (`npm test`); both migrations have been applied to the specified remote development project. No consent text is seeded. An authorized administrator must publish reviewed text before participants can use the consent-gated workflow. The existing Auth settings and accounts remain shared with BOET. Do not use this platform for real data until production security, legal and operational work is complete.

See `docs/IMPLEMENTATION_STATUS.md` for current implementation, administrator provisioning, known blockers and `/photo/` deployment instructions.
