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

## 16:03 — finished
- Cold smoke test (sub-agent, frozen skill at 72b8d29, topic "the scheduler: how a scheduled job becomes a trigger"): 2 chapters, 20 steps, 55 refs; its own clock 15:43:32 → 15:54:08 (10.5 min); harness 703 s and 210,500 tokens, 63 tool calls. Spot-check 20 claims: 15 held, 5 corrected (2 substantive). Page published untouched to system-map/site/orchestrator/smoke-scheduler/ (it runs the engine as it was at 72b8d29).
- What it stumbled on, and the change made:
  1. `st: 'hot'` on a token = unreadable, passed every check → lint now rejects a state or edge kind that does not exist for that kind of element; reference lists node and token states separately.
  2. Point end on a vertical edge gave a sideways arrowhead (zero-length last segment) → engine drops duplicate route points. Integer-only anchor percentages → decimals accepted (`'a.b.37.5'`); the original `orch.r.82.6` now means what it says.
  3. `shoot --wait 450` captured a token still gliding in from another chapter → shoot lets the previous step settle unless it has just shot it.
  4. Audit flagged nothing while 7 real problems were on screen → SKILL.md says exactly what the audit can and cannot see.
  5. `spot` cut excerpts silently at 40 lines → 60 lines, and it says when it cuts. Labels were claims outside facts.md → build adds `[on screen: …]` to each claim line.
  6. Gate table did not say arrows and tokens count → it does now.
  7. `quiet` only per step → `quiet: 'id id'` for single elements.
  8. Size rule of thumb too generous for small kinds; lane title height missing → both in the reference.
  9. Rewrote captions to avoid a third line → reference says three lines fit.
  10. Storyboard step asked for one section of the reference, authoring for all of it → read it all first.
  11. `--src` for spot, where to run audit/shoot, storyboard not kept in sync → stated.
  New lesson added: trimming a caption to the word limit is where a false generalisation gets in.
- Wanted by the cold agent and NOT built: a token that spawns from another or appears and moves in one step; a contrast check; a caption-lines check.
- Map mechanics tested by hand (/tmp, not kept): a box with `href` to a built topic is a link and navigates; one to a missing topic is a plain box (build warns, DEAD_LINKS); data-id / data-step / data-refs present on nodes, edges and caption. The survey PROCEDURE itself has not been run by an agent.
- Headless Chrome against the tailnet HTTPS URL once reported `net::ERR_CERT_VERIFIER_CHANGED`; clean on re-run. From disk it does not arise.
- Conversion of the orchestrator example: 15:26 → 15:40 published and looked at (about 15 minutes, interleaved with writing the scripts). Its 49 shortened captions were cut, not re-verified against the code; only the two new steps in chapter 5 were written from the lines.
