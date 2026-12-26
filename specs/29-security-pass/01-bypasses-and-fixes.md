# 29 - Security pass before going public (2026-12-26)

Goal: find what someone could get past on this site, fix it, and prove each fix with a
test that performs the bypass (`apps/api/podcast/tests/test_security_bypasses.py`).
The reusable half (scan, baseline, `security-check` skill) lives in the private dev-stack repo.

## Fixed

| What someone could do | Cause | Fix |
|---|---|---|
| Send more writes than the limit allows, by sending them in parallel. Measured live: 66 calls over 3 connections, none refused | Django-Ninja's throttle reads the history, adds to it and writes it back, so parallel calls overwrite each other | One atomic counter per window (`cache.add` + `cache.incr`) in `throttling.py`. Local, real Redis: 80 parallel calls, 60 let through |
| Never reach the limit while signed out, by opening a new connection per call. Found by re-testing the live site after the first deploy: 75 calls, none refused | The key was the whole `X-Forwarded-For` list, which differs per connection on Railway | The key is Railway's `X-Real-IP` (IPv6 grouped by /64). Signed-in members were always counted by user id |
| Slip a NUL byte past the guard (a 500) | The guard only read bodies that said they were JSON and were small | It reads every body, whatever the `Content-Type` or size. JSON nested too deep is a 400 |
| Use a Clerk token made for another website | `azp` (the site a token was made for) was not checked | It must be in `CLERK_AUTHORIZED_PARTIES`, which in production defaults to `CORS_ALLOWED_ORIGINS` |
| As a moderator, rewrite a member's comment under the member's name | `edit_comment` accepted staff | Owner only. Moderators still hide, with a reason |
| Upload a web page named `.png` as a membership screenshot | Type and extension came from the browser | `services/uploads.py` reads the bytes: PNG, JPEG or WebP, 40 MP at most, random name |
| Use known holes in packages (23 on the web side, 3 critical, among them remote code execution in Next.js below 16.4.1) | Old versions | Next.js 16.5.3 and the rest: 0 left. Django, PyJWT, Pillow, sqlparse, urllib3 and certifi updated |

`.github/workflows/security.yml` checks both lock files on every push and every Monday. It is
separate from CI because the API deploy waits for CI, and a new advisory must not block a fix.

## Checked and fine

Every endpoint works on `request.auth`, role changes are admin only, webhooks are signed, search
filters are escaped, there is no raw SQL and no raw HTML from users, no key anywhere in the git
history, CORS refuses other sites, the API map is off in production, and faking
`X-Forwarded-For` does not reset the limit (Railway overwrites it).

## Still open

- `CVE-2026-137940` in Pillow has no fixed release. It needs a TIFF and `ImageMath`; uploads
  accept neither. Remove the exception in `security.yml` once a release exists.
- The admin sign-in page is on its default address and has no two-step sign-in (failed tries are locked by `axes`).
- Reads, search included, have no rate limit.
- `main` has no branch protection and Actions are pinned to tags, not commits.
- This was a review by hand plus scans, not an outside penetration test.
