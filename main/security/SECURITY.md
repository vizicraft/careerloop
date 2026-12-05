# Security notes (CareerLoop)

## Implemented controls
- Passwords hashed with bcrypt (`bcryptjs`, cost 12). No plaintext passwords stored.
- Auth uses signed JWT (HS256) in `httpOnly`, `sameSite=lax` cookie (configurable `secure` in production).
- Input validation on auth/listing payloads via Zod (length limits, URL/email validation, enums).
- SQL uses prepared statements (`node:sqlite` / SQLite) to prevent SQL injection.
- Security headers via Helmet (CSP, frame-ancestors none, object-src none, referrer policy, nosniff).
- Rate limiting on API and stricter limits on auth endpoints (app-level + nginx edge limits in compose).
- Request body size limit (`100kb`).
- CORS restricted by explicit `CORS_ORIGIN` allowlist (disabled by default for same-origin).
- Admin-only mutations for jobs/events; role checked server-side.
- No secrets in client code. Secrets via env vars / deployment secret manager.
- Health endpoint for liveness checks.

## Required before production
1. Set strong secrets/env:
   - `JWT_SECRET` (32+ random chars)
   - `ADMIN_PASSWORD` (strong, unique)
   - `COOKIE_SECURE=true` behind HTTPS
   - `TRUST_PROXY=true` when behind nginx/load balancer
2. Run behind TLS (HTTPS) at load balancer/nginx.
3. Use managed backups for SQLite volume (or migrate to managed Postgres for multi-node writes).
4. Enable centralized logs/monitoring/alerts.
5. Run security tests (below) and fix findings.

## Security testing
- Dependency audit: `npm audit --omit=dev`
- Local smoke checks: start app, run `npm run security:smoke`
- Auth/rate-limit manual tests: verify login brute-force throttling, invalid payloads, role checks.
- DAST/scanner (recommended in CI/staging): OWASP ZAP baseline against deployed staging URL.
- Shannon (AI pentest): https://github.com/KeygraphHQ/shannon
  - Run only against an environment you own (staging) with explicit authorization.
  - Provide target URL + auth flow; review and remediate findings before production.
- PentAGI (agentic pentest): https://github.com/vxcontrol/pentagi
  - Run only against authorized staging targets; export report and track fixes.

## Scale notes ("million users" readiness)
- Stateless app containers behind load balancer; scale horizontally.
- SQLite is good for single-node/small-medium workloads. For true million-user/high-write production, migrate to PostgreSQL (managed) and keep this API stateless.
- Add CDN for `public/assets` (images/video are large), DB connection pooling (Postgres), Redis for shared rate limits/sessions if multi-node.
- Add observability (metrics, error tracking, request tracing) and autoscaling.
- Load test with k6 before launch (see `k6/smoke.js` / add full scenario).
