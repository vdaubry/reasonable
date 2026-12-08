# Working notes (resume from here if the job is killed)

Started 08/12/2026 15:26. Brief: package the option-1 orchestrator walkthrough as a reusable agent skill, no sidebar.

## Done
- 15:27 bare repo /srv/git/walkthrough.git (ACLs copied from richard3d.git), clone ~/projects/walkthrough, worktree .worktrees/package.
- 15:31 engine copied from site/orchestrator/option-1 and panel code removed (engine.js 315 → 283 lines, style.css 195 → 168). Refs kept as data-id / data-step / data-refs.
- 15:33 example content: detail objects and `d:` keys stripped by script (165,565 → 73,293 bytes for chapters 01–11).
- 15:36 scripts: load, lint, build, spot, cdp, shoot, audit (+ audit-page.js).
- Lint on the stripped original: 52 captions over 45 words (max 68), 2 steps with 10 new elements (5.5, 5.6), 2 refs with the old `!` suffix. Fixed in content: 49 captions shortened (cut only), 5.5 and 5.6 split into four steps, 11.3 split into two, `!` removed. 91 → 94 steps.
- Example builds: 94 steps, 259 refs checked at bfe3227; audit: rewind ok, console clean, layout nothing flagged.

## To do
- publish example to system-map/site/orchestrator/walkthrough/, look at ≥15 screenshots
- SKILL.md, reference/authoring.md, README.md (verify install paths for Claude Code and Codex)
- cold smoke test with a sub-agent (scheduler topic), publish to site/orchestrator/smoke-scheduler/, fix the skill from what it stumbled on
- merge to main, push, delete worktree and branch

## 15:44
- Example published to system-map/site/orchestrator/walkthrough/ and checked from the live URL (16 screenshots at 1440×900, console clean).
- SKILL.md, reference/authoring.md, README.md written. Install paths: Claude Code `~/.claude/skills/<name>` (official docs, symlink supported); Codex `~/.agents/skills/<name>` (official docs; not run here).
- Cold smoke test launched 15:43:19 with a frozen copy of skill/ (commit 72b8d29) in system-map/smoke/skill. Output expected in system-map/smoke/walkthroughs/scheduler. When it returns: publish as-is to site/orchestrator/smoke-scheduler/, fix the skill for what it stumbled on, record here.
