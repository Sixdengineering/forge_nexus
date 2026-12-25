---
name: forge-product-architecture
description: Plan and scope FORGE NEXUS milestones, architecture, decision records, status and handovers; use before new milestones or project-wide changes.
---

# Product architecture and delivery
## Workflow
1. Read the root CLAUDE.md, PROJECT_BRIEF.md, PROJECT_STATUS.md and the current milestone acceptance criteria. Resolve contradictory directions in favor of the user's latest explicit instruction; ask only for decisions that block progress.
2. Confirm the active root is D:\FORGE_NEXUS. Never inspect, edit, run, migrate, delete or package the previous Steel Factory project, PCVR or Quest copies, their backups, or signing keys. No Unreal or headset tasks in this web project.
3. State the milestone, small implementation plan, affected paths and tests. Do only that milestone. Pause at its acceptance gate before broad new features.
4. Prefer a local static web prototype using React, TypeScript, Vite, Three.js/R3F, with a single typed simulator, asset registry and media manifest. Avoid premature backend, authentication, cloud deployment or external services. Confirm dependencies and current official docs before installing. Use project-local dependencies and lockfiles. Do not silently change global installations.
5. Keep user-facing design distinct, accurate and original. All plant layouts and measurements are representative or synthetic until validated. No claims of physical connection, prediction or process optimization without evidence.
6. Save a small changelog and test results under PROJECT_STATUS.md and 08_Checkpoints. Use a git commit if a repository is set up and the user permits it; never commit secrets or large raw media. Keep full build logs in files and summarize failures rather than dumping logs into chat.
## Gates
- M0: local project inventory and tool availability; no paid generation or deployment.
- M1: browser shell, navigation, placeholder 3D scene and observable interaction; no full plant or AI.
- M2: detailed single-equipment reference and GLB pipeline with responsive inspection.
- M3: representative HSM scene and consistent cinematic viewpoints.
- M4: deterministic simulation, alerts, charts and historical playback.
- M5: optional AI interface and then authorized deployment. No paid/API work without approval.
A pause/resume handover must contain current branch or checkpoint, milestone, exact paths, changed files, test evidence, issues and the next single action. Don't call a stage complete if tests weren't run. Stop child processes you started at the end unless a requested preview must stay active.
## Example
Request: "Build the whole HSM". Answer with milestone plan; implement only the agreed gate and show the local URL, tests and next decision.
