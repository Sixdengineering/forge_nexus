---
name: forge-industrial-frontend
description: Design and implement the original FORGE NEXUS React/TypeScript browser interface, cinematic navigation, interactive controls, responsive layout and accessibility; use for UI and user experience work.
---

# Industrial frontend
## Visual contract
Premium industrial architectural experience, not a HUD or crowded sci-fi dashboard. Use graphite #080D14, panels #101D2D, steel #8291A3, cyan #24CBE8, heat amber #FF9B35, critical red #E34D57. Neutral readable text, clear contrast, restrained borders, a consistent type hierarchy and ample spacing. Use original branding; do not reproduce the condo reference or existing proprietary UI exactly.
Default Experience mode emphasizes the full-screen plant view with minimal relevant labels. Command Center mode adds structured analytics. Named stages: Site -> HSM Cutaway -> Process Hall -> Equipment -> Intelligence; consistent back path, breadcrumb and Home. Navigation is functional and keyboard reachable. Use actual generated Blender media only when available; visibly mark placeholders, never imply stock/AI media is the plant.
## Implementation
- Use React + TypeScript with typed props/state. Use one simulation store as truth, not independent random numbers in panels. Central asset IDs tie selection, 3D, charts and status together.
- Use semantic buttons and links, focus-visible, ARIA labels for icon-only actions, keyboard navigation, Escape/back where expected, reduced-motion preference, readable at 1280x720 and 1920x1080. Mobile/tablet can simplify 3D.
- Keep camera selection, presentation state and telemetry separate. Handle loading, asset failures and WebGL unavailable; offer static fallback. Lazy-load expensive scenes; avoid heavy animations on every data update.
- No fake working controls. If a future feature is not implemented, label unavailable or omit. No public login, AI chat or backend in M1. Simulation controls must explicitly say they affect only synthetic demo state.
- Use local approved assets only, with rights recorded. Do not hotlink random images. No customer details, unapproved branding, fake certification or invented measured metrics.
## Acceptance
Home, HSM, asset focus, Back and reset work with keyboard/mouse. Test no toggle gets trapped; no clipped labels, console errors, broken images or uncontrolled page scroll. Capture 1280x720 and 1920x1080 actual local screenshots and note browser. Report any untested device.
## Example
"Create HSM overview" -> original hero and selectable zones, loading/fallback and Back; do not implement unrelated analytics.
