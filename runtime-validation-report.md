# Runtime Validation Report

**Generated**: 2026-11-25T17:01:41-03:00
**Target**: `C:\Users\pedro\Nexa`

## Summary

| Step | Status | Exit Code | Details |
|---|---|---:|---|
| Startup | PASS | 0 | Backend restarted; `GET /api/health` returned 200 and frontend route returned 200. |
| Django check | PASS | 0 | `python manage.py check`; no issues. |
| Buyer portal tests | PASS | 0 | 6 focused tests passed for supplier catalog access, forced client binding, order privacy, denied internal operations, and access creation response. |
| Frontend build | PASS | 0 | TypeScript and Vite production build passed. Vite reported existing chunk-size and Browserslist freshness warnings. |
| Unauthenticated API checks | PASS | 0 | B2B showcase and client portal-access endpoint both returned 401 without credentials. |
| Browser E2E | UNVERIFIED | n/a | Browser launch failed: Playwright Chromium executable is missing under `C:\Users\pedro\AppData\Local\ms-playwright\chromium_headless_shell-1200\`. No browser was installed. |
| Authenticated customer journey | UNVERIFIED | n/a | No customer credentials/test tenant were provided; did not create test orders or write test data into the development database. |

**Overall**: NEEDS SIGN-OFF — implementation builds and focused backend tests pass, but authenticated browser testing is still needed.

## Changes Applied

- Added buyer account creation/reset from the supplier's client record, using the client's email and a supplier-defined permanent password.
- Added a dedicated buyer login route and role-specific redirects/route protection.
- Removed the buyer selector from the portal. The backend now derives the buyer and supplier from the authenticated account and limits catalog/orders to that association.
- Blocked buyer access to internal B2B batches, approval, dispatch, and reverse trace operations.
- Kept buyer account email/name synchronized when its supplier edits the associated client; deleting the client removes the linked account via cascade.

## Environment and Evidence

- Docker and PostgreSQL were available; backend restart completed.
- Node.js was available in the frontend container.
- Browser automation was attempted but could not start because Chromium is not installed. No isolated browser download was approved or attempted.
- `GET /api/health`: 200.
- `GET /portal-b2b/login`: 200.
- Unauthenticated `GET /api/b2b/vitrine`: 401.
- Unauthenticated `POST /api/clients/303/portal-access`: 401.
- Backend test file: `backend/nexa_backend/tests.py`.
