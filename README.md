# Recruiter CV Analyzer

This workspace contains a full-stack SaaS starter for **Recruiter CV Analyzer**: a FastAPI backend with PostgreSQL, Google + JWT auth, Stripe-powered subscriptions, hybrid keyword/semantic CV analysis, admin controls, and a React front end that ties it all together.

## Backend (FastAPI + PostgreSQL)

### Setup
1. Copy `backend/.env.example` to `backend/.env` and fill in your secrets (PostgreSQL URL, JWT secret, Google OAuth credentials, Stripe keys, SMTP credentials).
2. Install dependencies: `python -m pip install -r backend/requirements.txt`.
3. Make sure PostgreSQL is reachable and the database exists. The server will call `Base.metadata.create_all()` on startup, so no manual migration is required for this scaffold.
4. Start the server during development: `cd backend && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`.

### Supabase PostgreSQL
If you’re using Supabase, set `DATABASE_URL` in `backend/.env` to your Supabase connection string.

- **Direct connection (recommended for local dev):**
	- `DATABASE_URL=postgresql+asyncpg://postgres:<PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres`
- **Pooler connection (PgBouncer):**
	- `DATABASE_URL=postgresql+asyncpg://postgres.<PROJECT_REF>:<PASSWORD>@aws-<REGION>.pooler.supabase.com:6543/postgres`

Notes:
- If your password has special characters, URL-encode it.
- The backend auto-enables SSL and disables asyncpg statement caching when the host contains `supabase`.

### Highlights
- JWT + Google OAuth (`/auth` endpoints) with password reset via SMTP.
- Job/Candidate management with file handling, hybrid scoring (`keyword + SentenceTransformer`), CV export, usage tracking, and demo limits.
- Admin APIs for user/plan management, usage insight, and Stripe payment history.
- Stripe `/payment/checkout` + `/payment/webhook` hooks keep subscriptions in sync.
- Utilities include rate limiting, logging, email helpers, and resumable file storage in `uploads/`.
- `settings.allowed_hosts` controls CORS origins; configure as `*` during local dev.
- Bulk ZIP + single/multi CV uploads queue asynchronous processing, structured parsing, and email notifications when ATS results arrive.
- Fraud utilities track demo usage by email/IP/device fingerprint, and admin analytics/fraud dashboards inspect abuse patterns.

## Frontend (React + Vite)

### Setup
1. Copy `frontend/.env.example` to `frontend/.env` and configure `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`, and `VITE_STRIPE_PRICE_ID`.
2. Install packages: `cd frontend && npm install`.
3. Run the dev server: `npm run dev` (defaults to `http://localhost:3000`).
4. Build for production: `npm run build` and serve the `dist/` output with your static host.

### Features
- Landing/login flows (email password + Google OAuth) and free demo messaging.
- Dashboard with job creation, CV uploads, hybrid candidate scoring, and CSV exports.
- Dedicated job pages, subscription upgrades (Stripe checkout), admin control center, and profile management.
- Context-based auth, Axios API helpers, purpose-built typography, and gradient theming.

### Deployment Notes
- The frontend talks to the backend through `VITE_API_URL`, so point that at your deployed FastAPI service.
- Configure Stripe webhook forwarding to `https://your-domain/payment/webhook` and use the webhook secret in `.env`.

## Testing the Flow
1. Register a recruiter and create a demo job (free plan limit: 1 job + 3 CVs).
2. Upload PDF/DOCX resumes to `/candidates/upload/{job_id}` to see keyword + semantic matching combined into an ATS score.
3. Upgrade through Stripe to unlock additional CV allowances.
4. Log in as `admin` (set `role` on a user directly in the database) to manage subscriptions, usage, and payments.

## Directory Layout
- `backend/`: FastAPI app with routers, services, models, and utilities.
- `frontend/`: Vite-powered React SPA with context, hooks, and styled components.

Enjoy building and deploying Recruiter CV Analyzer!