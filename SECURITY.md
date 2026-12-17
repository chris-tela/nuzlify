# Security

## Reporting a vulnerability

Please don't open a public issue for security problems.

Report them privately through GitHub: on the repository's **Security** tab,
choose **Report a vulnerability**. Include what you found, how to reproduce it,
and what an attacker could do with it.

You'll get a reply within a week. Once a fix is out, you're welcome to be
credited in the release notes.

## What's in scope

- The API in `src/backend/` (authentication, game files, save import).
- The web app in `src/frontend/`.
- The live site, nuzlify.com, as long as you only test with your own account
  and don't degrade the service for others. Don't run automated scanners or
  load tests against it.

Scraping the public data endpoints isn't a vulnerability; they're rate limited
on purpose (see "Rate limits" in the README).
