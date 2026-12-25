---
name: forge-testing-release
description: Verify local application features, browser rendering and deployment readiness; use for tests, screenshots, regression, checkpoints, release documentation and controlled publication.
---

# Tests and release
## Local gate
Read milestone acceptance tests first. Use project-local npm install (lockfile when available), typecheck, lint, automated unit tests and build; choose tools already approved. Run dev server on localhost only, inspect actual browser when available. Distinguish installed/compiled/running/visually checked/physically tested. Never claim an unrun test passes.
Test selection, Back/Home/reset, loading/error fallback, keyboard, resize, all controls, seeded simulation and alert/replay consistency. Check console/network, broken paths, missing materials, screenshots at requested resolutions, source originals intact. If no browser or machine access, report exactly which visual tests user must do. Run tests on relevant hardware; avoid background processes holding assets open.
## Release and security
- No public deployment, Git push, remote tunnel or LAN binding until user explicitly authorizes that action. Default localhost; no secrets, real data, source .blend or raw CAD in public assets. Private repo if approved; never force push or change system-wide settings. Record asset licenses and limits.
- Verify build folder only contains public runtime assets and no secrets, hidden credentials, real client documentation or old project data. API keys server-side only, with limits. Simulated label visible. No misleading claims about live twin or engineering validation.
- Request approval before Cloudflare or other hosting, external uploads, spending, auth or real industrial connectivity. On approved deployment verify production URL, actual content, navigation, cache, HTTPS, CORS and asset load. Check 25 MiB per-file Pages constraint if selected; split or separately approved object storage for large assets.
- Provide version, checksum manifest where useful, readme, known limits, and rollback. Preserve last known good local build. Stop owned previews/test processes at end unless user asks to keep preview alive.
## Report
Milestone/version, changed files, commands run/results, screenshot paths, real vs mock data, missing tests, known defects and next gate. Ask before replacing existing files. Stop at milestone gate, not a new project phase.
## Example
"Publish now" -> check approved assets/public content, explicit authorization, deployment plan and production smoke tests; don't expose localhost or assume a public URL already exists.
