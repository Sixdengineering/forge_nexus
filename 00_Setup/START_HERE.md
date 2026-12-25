# Start FORGE NEXUS — Windows, step by step
This kit is planning and skills only; nothing is installed automatically.
1. Save and extract the outer Starter Kit zip directly to D:\ (one FORGE_NEXUS folder). Check D:\FORGE_NEXUS\CLAUDE.md and D:\FORGE_NEXUS\.claude\skills. Do not overwrite an existing unrelated folder; choose a different root and update prompts if necessary.
2. Finish/close old Steel Factory Claude session only after saving its status. Leave old projects and Unreal binaries intact. No need to uninstall or open Unreal; no Quest needed. Start a new empty Blender file later; never overwrite the old .blend. No asset import yet.
3. New ChatGPT conversation or new project named FORGE NEXUS (separate from Steel Factory). Attach PROJECT_BRIEF.md and PROJECT_STATUS.md and paste NEW_GPT_CHAT.txt. Optionally attach approved design references. Don't ask GPT to execute parallel local changes.
4. Claude Desktop: start a new local workspace/session and choose exactly D:\FORGE_NEXUS. Do not select old Unreal project. Disable old Unreal MCP connector for this new work if possible without impacting other sessions. Do not delete old connector or change its config. Local filesystem access is needed; browser/cloud-only chat may not access D:\.
5. Skills: for Claude Desktop/Claude web, enable file creation/code execution if needed, use Customize > Skills > + > Create skill > Upload a skill (or Plugins > Add > Upload plugin if that is your interface). Upload each of the eight individual ZIPs in 00_Setup\Claude_Skill_ZIPs, one at a time. Each has one skill folder at zip root, SKILL.md inside; do NOT upload the outer starter kit as a single skill. Inspect contents first. Skills may be account-wide; their project conditions avoid unrelated work, and you can disable when not needed. If your version doesn't support custom uploads, select local folder and ask Claude to read relevant local SKILL.md manually. For Claude Code, .claude\skills already exists in this project; no global copy required. Verify which mode actually loads the skill and avoid duplicate global/project registrations if unnecessary.
6. Paste NEW_CLAUDE_SESSION.txt. This is M0 only; no installations, rendering or coding. Wait for report. Paste its summary into the new GPT chat.
7. Only after approving M0, send M1_AFTER_APPROVAL.txt to Claude. Claude will ask for any missing tools and make a local preview. Common dev URL http://localhost:5173 but use actual URL. Never open port publicly. Do not authorize paid Higgsfield, cloud deploy, real data or global installs yet.
8. For later handovers, attach latest PROJECT_STATUS.md and PROJECT_BRIEF.md in new sessions and resume only current gate. Don't run two agents editing same files.
Official skill docs: https://support.claude.com/en/articles/12512198-how-to-create-custom-skills ; https://support.claude.com/en/articles/12512180-use-skills-in-claude ; https://code.claude.com/docs/en/skills . Interface labels can change.
## Skill list
- forge-product-architecture
- forge-industrial-frontend
- forge-industrial-3d-assets
- forge-digital-twin-simulation
- forge-cinematic-media
- forge-web-3d-performance
- forge-testing-release
- forge-ai-copilot
## Import smoke test
Ask Claude in the new session: 'For a fictional HSM stand, which FORGE NEXUS skills would you use for GLB export, telemetry and browser tests? State their names and the local paths/registration evidence. Do not edit files.' Then check it actually loads appropriate skills on a small milestone. This kit was structurally validated, not executed or imported inside your Claude account.
