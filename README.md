# STUDYLF

STUDYLF is a React + Express + MongoDB Atlas platform for founders, investors and mentors.

## Run locally

```bash
npm install
npm run dev          # API on :3001, Vite on :5173 (proxies /api to :3001)
```

Build for production with `npm run build`.

## Environment

Copy `.env.example` to `.env` (or inject these variables into your process manager).
The Node server does not load `.env` automatically; Vite only exposes `VITE_*` values.

Server-side only (never prefix these with `VITE_`):

- `PORT` (default `3001`)
- `JWT_SECRET` — generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. If unset, a local secret file is generated at `server/data/.jwt_secret`.
- `GOOGLE_CLIENT_ID` — required to verify Google ID tokens on the server.
- `GEMINI_API_KEY` / `OPENAI_API_KEY`, `SMTP_*` / `RESEND_*`, `GOOGLE_CALENDAR_*` — optional integrations.

Client-exposed (public values):

- `VITE_GOOGLE_CLIENT_ID` — must be the **same** Web Client ID as `GOOGLE_CLIENT_ID`.
- `VITE_API_BASE_URL` — leave empty locally (Vite proxies `/api` to `:3001`). On Vercel, set it to the absolute origin of the deployed API (for example `https://api.your-domain.com`) if `/api` is not proxied by the platform. The backend must allow the Vercel origin via CORS.

No Google Client Secret is required: sign-in uses Google Identity Services ID tokens, verified against Google's JWKS.

### Google Cloud setup

- Create an OAuth 2.0 Client ID of type **Web application**.
- Add the local and production origins to **Authorized JavaScript origins**
  (e.g. `http://localhost:5173`, `https://your-domain`).
- Add the corresponding client ID to both `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`.
- This flow does **not** use a backend redirect URI, so `redirect_uri_mismatch` does not apply.
- Minimum scopes: OpenID profile and email. Gmail access is never requested.
- Both `http://localhost:5173` and `https://stud-lyf.vercel.app` are configured as Authorized JavaScript origins.
- On Vercel, set `VITE_GOOGLE_CLIENT_ID` (and `VITE_API_BASE_URL` if needed) in Project Settings → Environment Variables, and set `GOOGLE_CLIENT_ID` on the deployed API host. No Client Secret is needed.

## Authentication & onboarding flow

```text
/auth (Google or email) → basic account → /onboarding/role
  → /onboarding/{founder|investor|mentor} → /dashboard/{role} → /profile
```

- `AuthGate` checks the session via `GET /api/auth/me` and redirects to `/auth` when unauthenticated.
- Every protected API re-reads the user and role from MongoDB; the frontend URL is never trusted.
- Dashboard access is not blocked by optional profile fields; users can save progress and finish later.
- Logout calls `POST /api/auth/logout`, which revokes the token server-side. Password resets bump `token_version`, invalidating older tokens.

## Key API routes

Auth/session: `POST /api/auth/register`, `/api/auth/login`, `/api/auth/google`,
`/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `GET /api/auth/me`.

Onboarding/profile: `GET /api/onboarding/status`, `POST /api/onboarding/role`,
`PATCH /api/onboarding/{founder|investor|mentor|expert}`, `GET /api/profile`, `PATCH /api/profile`.

Existing workspace, opportunities, document, admin and AI APIs are unchanged.

## Production data / seed policy

No business data is hardcoded in React production components and no records are seeded at application startup. `initSchema()` creates empty tables only; production starts with an empty database and every public record is created through `/adminportal`. `GET /api/public/stats` returns database-derived aggregates, and public pages show intentional empty states when the database is empty. `npm run seed:dev` is a strictly development-only script (blocked when `NODE_ENV=production`) that creates demo accounts on a local machine — never run it against production data. Database files, backups, generated secrets and uploaded files are excluded from version control via `.gitignore`; do not copy a development database containing demo accounts into production.

## Admin portal (`/adminportal`)

The admin portal is a privileged, server-authorized content and ecosystem control center. It is not a normal user dashboard.

- Create the first administrator on the server (never through a public API):
  `npm run admin:create -- --email admin@example.com --name "Admin" --password "<12+ chars>" --role admin`
- Sign in at `/auth`, then open `/adminportal`. Admin roles are `admin`, `super_admin`, `content_manager`, `moderator`.
- Every `/api/admin/*` endpoint is protected by `requireAuth` → `requireAdmin` → a permission check. Role and permissions are re-read from the database on every request; nothing from the browser (URLs, localStorage, request bodies) is trusted.
- Content is managed through the `opportunities` table as the single source of truth. The Grants, Accelerators, Incubators, Programs, Investors and Mentors admin sections are filtered views of that table. Only `PUBLISHED` records appear in the public product.
- Publishing workflow: `DRAFT → PUBLISHED → ARCHIVED`. Unpublish/archive immediately removes public visibility. Delete requires confirmation and is audited.
- Privileged actions are recorded in `audit_logs` (actor, action, resource, id, timestamp, safe metadata).
- `GET /api/public/content` serves admin-managed announcements; published blog posts feed the public Startup News section.
- Media is URL/ID-based. Upload real files via the authenticated document API and reference the document in admin forms; binary files are not stored in MongoDB.

### Admin API structure

`GET/PATCH /api/admin/me`, `GET /api/admin/overview`, `GET/POST/PATCH/DELETE /api/admin/{opportunities,grants,accelerators,incubators,programs,investors,mentors,schemes,competitions,fellowships}/:id`, `POST .../:id/publish|unpublish|archive`, `/api/admin/blog-posts`, `/api/admin/content`, `/api/admin/users`, `/api/admin/founders`, `/api/admin/audit-log`, `/api/admin/permissions`.

### Tests

- `npm run test` — runs `test:admin` (role/API protection, permission grants, publishing workflow, audit log) and `test:product` (admin → public publishing, founder save flow, DB-driven counts). Both use isolated temp databases and never touch production data.

## Data model

`users` holds account identity (`auth_provider`, `provider_account_id`, `google_id`,
`avatar_url`, `email_verified`, `role` nullable until selection, `onboarding_completed`,
`token_version`, timestamps). Role-specific data lives in `founder_profiles`,
`investor_profiles`, `mentors`/`experts` and `startup_profiles`.
## Production database & storage note

MongoDB Atlas is the only production data store. `mongo.js` creates collections and indexes on
first boot; all public records are created through `/adminportal` or real user flows. Binary files
are stored in S3-compatible object storage (`storage.js`); MongoDB holds metadata/references only.
There is no SQLite database and no SQLite fallback. `server/data/` and `server/uploads/` are
gitignored local-development runtime directories, not production data sources.

## Production deployment (Railway)

The backend is a standalone Express service. Deploy it as a web service from this repository:

- Build: `npm run build` (frontend assets; not required to serve the API)
- Start: `npm start` → `node server/index.js`
- Runtime: Node >= 22.5 (see `engines` / `.nvmrc`)
- The server binds `0.0.0.0` on `$PORT` (Railway injects it).
- `GET /api/health` is a safe readiness endpoint.
- `SIGTERM`/`SIGINT` close the HTTP server and database before exit.

Required production environment variables: `NODE_ENV=production`, a strong random `JWT_SECRET`,
and `FRONTEND_ORIGIN` (optional; defaults to `https://stud-lyf.vercel.app`). Configure Google
sign-in with `GOOGLE_CLIENT_ID`; the Vercel frontend uses `VITE_GOOGLE_CLIENT_ID` and
`VITE_API_BASE_URL`. See `.env.example` for the complete audited list. No secrets belong in this
repository.

Production requires `MONGODB_URI`, `MONGODB_DB_NAME`, `STORAGE_PROVIDER=s3` plus object-storage
credentials, and a strong `JWT_SECRET`. Startup fails fast if MongoDB or S3 configuration is
missing. No production data is stored on the Railway local filesystem.