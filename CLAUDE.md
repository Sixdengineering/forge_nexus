# FORGE NEXUS — project instructions
Scope: a localhost-first industrial HSM digital twin showcase with synthetic data. User Gaurav is product owner. ChatGPT handles design/specs; Claude executes local milestones. Root D:\SteelFactory and all old SteelFactory_* directories and Unreal/Quest/PCVR projects are protected: do not access, modify, launch, migrate or reuse anything from them without separate written permission. Work only in D:\FORGE_NEXUS (or its explicitly approved alternate). No Unreal Editor/project required; use Blender + browser.
Read PROJECT_BRIEF.md and PROJECT_STATUS.md when starting; follow current approved gate. Skill folders .claude/skills are project-scoped; Desktop skills may be imported separately from 00_Setup/Claude_Skill_ZIPs. If not natively loaded, read the relevant local SKILL.md on demand. No need to load all skills at once. Preserve user decisions. Do not install global tools or connectors unnecessarily; request permission when required. No Higgsfield, paid generation, AI API, external upload, real plant data, LAN binding, cloud hosting or Git push unless separately approved. Public-facing data is simulated and representative; no validated controls or predictions.
Use local Vite + React TypeScript + Three.js/R3F as proposed, verify official current docs and dependency compatibility. No software implementation until user authorizes M0/M1. Use project-local dependencies and localhost. Save compact results, raw logs locally, and progress/handover in PROJECT_STATUS.md; checkpoint at each gate. Limit speculation and test iterations; preserve prior versions; stop owned background jobs unless local preview requested. Report failures and untested checks honestly.

## Permanent milestone workflow (project owner, 2026-12-24)
Applies to every implementation milestone, together with the restrictions above.
1. Implement the approved scope.
2. Launch the application locally.
3. Open it in an actual browser.
4. Capture screenshots automatically.
5. Open and visually inspect the screenshots yourself.
6. Compare against the supplied design reference.
7. Identify visual and functional defects.
8. Correct defects independently.
9. Repeat testing and visual inspection.
10. Save evidence, checkpoint and completion report.
Passing automated tests alone does not establish visual quality. Do not ask the owner to do routine browser inspection, screenshots or debugging that you can do yourself. Use reasonable independent judgment for minor design and implementation decisions. After three correction cycles, report persistent blockers.

## Standard deliverable: review package (project owner, 2026-12-24)
Every completed milestone also delivers 08_Checkpoints/<milestone>_Review_Package.zip for the product architect:
screenshots of the milestone's main states (including an alternate camera view and a mobile layout), the current PROJECT_STATUS.md,
a performance and test summary, the relevant source files and package.json. Use verified current screenshots; capture missing ones automatically.
Exclude node_modules, build output, credentials, environment files, browser profiles and unrelated projects. Verify that the ZIP opens and report its path and size.

## M1D: design skills and coordination (2026-12-24)
`DESIGN.md` (repository root) is the authoritative visual direction. Its [Proposed] items need approval before implementation; [Built] items describe the current site.

Use a skill only when its job is the task at hand. Do not invoke them all.

| Skill | Responsibility | Use when |
|---|---|---|
| forge-product-architecture | Project scope and milestone control | starting or closing a milestone, scope questions |
| forge-cinematic-experience | Experience direction and camera choreography | journey, map, camera, transition, motion review |
| design-taste-frontend (third party, user-invoked) | Art direction and composition | the owner asks for a composition or art-direction pass |
| emil-design-eng (third party, user-invoked) | Interaction quality and animation refinement | the owner asks to refine presses, hovers, panels, timing |
| impeccable (third party, user-invoked) | Visual critique, accessibility and polish review | the owner asks for a critique, audit or polish pass |
| forge-industrial-frontend | Application implementation | building UI |
| forge-industrial-3d-assets | Machinery modelling and GLB production | approved modelling work |
| forge-digital-twin-simulation | Simulation correctness | anything touching sim state, readings, scenarios |
| forge-web-3d-performance | Rendering optimization | measured performance work |
| forge-testing-release | Testing and evidence | verifying and packaging a milestone |

forge-ai-copilot and forge-cinematic-media keep their existing roles (AI assistant milestones; media and rendered imagery).

Conflicts are resolved in this order: (1) the owner's latest instruction and approved decisions, (2) this file's restrictions, (3) PROJECT_BRIEF.md, (4) DESIGN.md, (5) forge-* skills, (6) third-party skills. A third-party preference never changes palette, typography, scope, simulation behaviour or accessibility rules on its own; report the disagreement instead.
Third-party skills: no hooks, helper scripts, launchers, downloads, installs or subagents without approval. Critiques are read-only unless edits are requested. Provenance and rollback: 00_Setup/THIRD_PARTY_SKILLS.md.

## Fast workflow (project owner, 2026-12-25, from M2E)
These defaults override the review-package section and the three-cycle limit above.
- At most two correction cycles, then report what remains.
- Build and targeted tests only. QA and reporting budget: 10 minutes, then stop and report.
- At most four screenshots. No ZIP, recording, repeated benchmarks or lengthy reports.
- Save a local checkpoint and update PROJECT_STATUS.md.
- Ask the owner for missing references instead of guessing.

## Version control (project owner, 2026-12-25)
Repository: https://github.com/Sixdengineering/forge_nexus (public), branch main, local root D:\FORGE_NEXUS. This is standing approval to commit and push to this repository only; it replaces "no Git push unless separately approved" for it.
- Before starting work, run `git fetch` and compare with origin/main. Integrate remote changes first and never discard them.
- Commit and push every completed meaningful change, with a descriptive commit message. Never force-push or rewrite pushed history.
- Keep PROJECT_STATUS.md current, in the same commit as the work.
- After each milestone, report the commit hash and whether the push succeeded.
- No automatic deployment. No ZIP backups: git history replaces the review packages described above.
- The repository is public. Check what is staged before committing: never secrets, credentials, personal data, real plant data or anything from Steel Factory projects. New third-party files need a licence that allows redistribution.
- .gitignore keeps dependencies, builds, logs and checkpoint copies out; large binaries use Git LFS (.gitattributes).
