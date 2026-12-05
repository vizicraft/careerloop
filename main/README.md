# CareerLoop

CareerLoop is a website for students and early-career professionals to explore job and internship listings, find career events, and manage an account.

## What is included

- Public landing page, jobs and internships, events, contact form, and account registration/login.
- Admin page at `/admin.html` for creating and deleting job and event listings.
- Express API with SQLite persistence.
- Interview preparation link redirects to `https://interview.careerloop.co.in/`.

The Career Passport described on the website is not implemented yet. Accounts currently store a name, email, password hash, and role; there are no student profile, resume upload, skills, projects, or application-tracking features. Contact messages are stored in the database but are not yet viewable in the admin page.

## Requirements

- Node.js 22 or newer (the app uses Node's built-in `node:sqlite` module).
- npm.

## Run locally

```bash
cp .env.example .env
```

Set a unique `JWT_SECRET` (at least 32 characters) and a strong `ADMIN_PASSWORD` in `.env`, then run:

```bash
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:3000>. The seed command adds sample jobs and events if the database is empty. Replace or remove those samples before using the site publicly.

The initial admin account is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` when the server starts. Existing accounts are not reset when these environment values change.

## Pages

| Path | Purpose |
| --- | --- |
| `/` | CareerLoop landing page |
| `/jobs.html` | Jobs and internships |
| `/events.html` | Career events |
| `/register.html`, `/login.html` | Account registration and login |
| `/account.html` | Basic account details |
| `/admin.html` | Admin listing management |
| `/contact.html` | Contact form |
| `/interview.html` | Redirect to the external interview preparation site |

## API

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/jobs`, `GET /api/jobs/:id`; admin-only `POST`, `PATCH`, and `DELETE /api/jobs/:id`
- `GET /api/events`, `GET /api/events/:id`; admin-only `POST`, `PATCH`, and `DELETE /api/events/:id`
- `POST /api/contact`
- `GET /api/health`

## Data storage

By default, local development stores data in `./data/careerloop.db`. Docker Compose stores it in the persistent `careerloop_data` volume at `/app/data/careerloop.db`. The database includes accounts, listings, contact messages, and audit records. Configure and test backups for the Docker volume before relying on it for production data.

## Checks

```bash
npm test
npm run lint
npm audit --omit=dev
```

With the app running, `npm run security:smoke` checks basic security headers and API behavior.

## Docker deployment

Set `JWT_SECRET` and `ADMIN_PASSWORD` in the deployment environment, then run:

```bash
docker compose up --build -d
```

Compose exposes Nginx on port 80; configure HTTPS at a trusted TLS-terminating proxy or load balancer. The current SQLite setup is intended for a single app instance. For multiple replicas or heavier write traffic, migrate to a managed database and use shared rate-limit/session infrastructure.

See [security/SECURITY.md](security/SECURITY.md) for additional production hardening guidance.
