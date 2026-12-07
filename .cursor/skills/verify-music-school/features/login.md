# Login & Session Cookie

## Sub-features
- Authenticate with email/username and password
- Verify HttpOnly cookie session via `/api/auth/me` and role redirect

## How to get to it (user POV)
Navigate to `http://localhost:3000/login` (or visit any protected route while logged out).

## Driving it with Chrome DevTools
1. Fill `#music-school-login-identifier` (`admin@musicschool.com`) and `#music-school-login-password`.
2. Click `#music-school-login-submit`.
3. Wait for redirect to `/` and verify `GET http://localhost:8080/api/auth/me` returns `200 OK` with user identity.

## Gotchas
- If the admin password has not been initialized in a fresh DB, run `go -C backend run ./cmd/set-admin-password -email admin@musicschool.com` first.
