# Third-party design skills (M1D, 2026-12-24)

Installed project-locally as reviewed manual copies: **Markdown, licence files and a manifest only**. No upstream script, hook, installer, asset or executable was run or installed. Each folder has a `SOURCE.json` with per-file SHA-256 (upstream and installed).

## Method
1. Commit resolved with `git ls-remote` (HEAD of `main`).
2. Only the needed paths were downloaded from that commit, not whole repositories (Impeccable is about 1 GB, Taste about 200 MB). Every downloaded file matched its git blob hash.
3. Staging: `00_Setup/_staging_M1D/`, outside `.claude`, with upstream `.claude` folders renamed `dot-claude` so nothing there is treated as configuration. It may be deleted.
4. Frontmatter, hooks, run-on-load command syntax, scripts, network and install instructions were searched. Entry files were read; long reference files were pattern-scanned, **not read line by line**.

## emil-design-eng
| Field | Value |
|---|---|
| Repository | https://github.com/emilkowalski/skills (not a fork) |
| Commit | `82d613b20ae1ef6e8c1951232d8f8edabf784f95` |
| Source path | `skills/emil-design-eng/SKILL.md` |
| Licence | MIT (`LICENSE`) |
| Installed to | `.claude/skills/emil-design-eng/` |
| Modifications | `disable-model-invocation: true`; project notice |
| Dependencies | none. Examples mention the Motion library, which is not installed |
| Findings | No hooks, scripts or commands. Refers to a sibling `choreograph` skill that was not requested, so that pointer is dead |

## impeccable
| Field | Value |
|---|---|
| Repository | https://github.com/pbakaus/impeccable (not a fork) |
| Commit | `a6ee310ec2cd7dd51334d47a111dd25fc38ecdef` |
| Source path | `.claude/skills/impeccable/` |
| Licence | Apache-2.0 (`LICENSE`, `NOTICE.md` preserved) |
| Installed to | `.claude/skills/impeccable/` (SKILL.md and `reference/`) |
| Modifications | `disable-model-invocation: true`; project notice; setup step 1 (run the launcher) replaced with "read the project files" |
| Not installed | `scripts/` (launcher, live-browser code, font index). The repository's `.claude/settings.json` and plugin hook files (SessionStart, PostToolUse, Stop) were **not** copied |
| Security findings | `impeccable.cmd` downloads a native `impeccable.exe` and writes under `%USERPROFILE%\.impeccable`; it also contains code that edits another tool's hook file on request. Neither is wanted here |
| Limitations | Commands that need the engine do not work: context loading, screenshot, detector, `live`, `generate`, `pin`, `hooks`, `doctor`. References also describe subagent use, which is not approved. Critique and guidance work from the text |

## design-taste-frontend
| Field | Value |
|---|---|
| Repository | https://github.com/Leonxlnx/taste-skill (not a fork) |
| Commit | `bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb` |
| Source path | `skills/taste-skill/SKILL.md` |
| Licence | MIT (`LICENSE`) |
| Installed to | `.claude/skills/design-taste-frontend/` (SKILL.md and `references/*.md`) |
| Modifications | **Automatic `Stop` hook removed** from frontmatter (it ran `node scripts/gate.mjs`, 600 s timeout); `disable-model-invocation: true`; project notice |
| Not installed | `scripts/`, `tools/`, `assets/` (about 100 MB, including fonts and video), `library/`, `subskills/`, reference JSON data |
| Limitations | Its layout draws, browser check, gate, button and font tools do not work. Its guidance conflicts in places with this project (eight-section pages, no badges or mono labels); `CLAUDE.md` and `DESIGN.md` win |

## Name conflicts and Windows
The three names do not collide with any project or bundled skill. Their trigger descriptions overlap, which is why all three are user-invoked only. Text-only copies have no platform dependency.

## Verification status
| Skill | Installed | Discovered | Invoked | Functionally verified | Unverified |
|---|---|---|---|---|---|
| impeccable | yes | yes, without restart | yes, once | critique guidance used on the landing page | engine commands (not installed); invocation after the user-only flag |
| design-taste-frontend | yes | yes, without restart | yes, once | composition guidance used | its tools (not installed); invocation after the flag |
| emil-design-eng | yes | yes, without restart | yes, once | interaction review table produced | invocation after the flag |

The invocations happened **before** `disable-model-invocation` was added. Whether the flag now hides them from automatic use, and that typing `/impeccable`, `/design-taste-frontend` or `/emil-design-eng` works, needs a new session and the owner typing the command.

## Rollback
From `D:\FORGE_NEXUS`:
1. Delete `.claude\skills\emil-design-eng`, `.claude\skills\impeccable`, `.claude\skills\design-taste-frontend` and `00_Setup\_staging_M1D`.
2. To undo all of M1D, also delete `.claude\skills\forge-cinematic-experience`, `DESIGN.md` and this file, and copy `08_Checkpoints\M1D_2026-12-24\before\CLAUDE.snapshot.md` over `CLAUDE.md` and `before\PROJECT_STATUS.md` over `PROJECT_STATUS.md`.
3. Start a new session. No global setting, dependency or application file needs restoring.
