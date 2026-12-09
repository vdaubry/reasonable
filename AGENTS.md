# Instructions for coding agents

Reasonable is an agent skill that documents a codebase as HTML pages: a map of the project, an
animated walkthrough of one area, and the impact of a spec or pull request. The skill is the
`skill/` folder; `skill/SKILL.md` is the procedure. Find your case below and do only that.

## You were asked to install Reasonable

Install only. Do not draw a map or build a walkthrough unless the user asks: a map costs about $1
and a walkthrough $5 to $10 of their model usage.

1. **Check the requirements** and stop with a clear message if one is missing:
   - `node --version` is 22 or later.
   - `git --version` works.
   - Chrome or Chromium is installed (`google-chrome`, `chromium`, `chromium-browser`, or the macOS
     app). If it is elsewhere, the user sets `CHROME=/path/to/chrome`.
2. **Ask two things** if the user has not said: install for all their projects or for one project,
   and for which agent (default: the one you are).
3. **Get the repository** if you are not already in a clone of it:
   `git clone https://github.com/vdaubry/reasonable.git ~/reasonable`.
   If `~/reasonable` exists and is this repository, run `git pull` there instead.
4. **Link the skill.** `REPO` is the clone.

   | Agent | All projects | One project |
   |---|---|---|
   | Claude Code | `~/.claude/skills/reasonable` | `<project>/.claude/skills/reasonable` |
   | Codex CLI | `~/.agents/skills/reasonable` | `<project>/.agents/skills/reasonable` |

   Create the parent folder, then `ln -s REPO/skill <destination>`. If the destination already
   exists and is not a link to this skill, stop and tell the user; never overwrite it.
5. **Verify:** `<destination>/SKILL.md` is readable and its first lines say `name: reasonable`.
6. **Codex only:** the skill's page checks start headless Chrome, which cannot run inside the
   Codex sandbox. Show the user the rule in `README.md` under "Other agents" (it lets three scripts
   of this skill, and nothing else, run outside the sandbox), and write it to
   `~/.codex/rules/reasonable.rules` only if they agree. Replace `~/reasonable` in it with the
   real path of the clone if it is elsewhere. Do not change their sandbox mode or other settings.
7. **Tell the user** to start a new session in the project they want explained and type
   `/reasonable map` (Claude Code) or `$reasonable map` (Codex), then open
   `walkthroughs/index.html`. Mention the cost above.

## You were asked to use it on a project

Read `skill/SKILL.md` and follow the procedure that matches the request (`map`, an area, or
`impact`). Write only inside the output folder, never commit, never edit the project's other files.

## You were asked to change this repository

- **No dependencies.** Plain Node 22, no `package.json`, no network. Keep it that way.
- **The skill holds no sample names** for groups, areas or topics: an agent copies them.
- **Loosen no gate to make a page pass.** Fix the content.
- **Check before you commit:**
  `node skill/scripts/lint.mjs examples/orchestrator` reports 0 failures, and
  `node skill/scripts/audit.mjs examples/orchestrator` reports `rewind: ok` and `console: clean`.
- **A change to the procedure is proven by a run**: build one walkthrough with it on a real codebase
  and look at the screenshots.
- `README.md` is for people. Keep the quick start there and the install table here saying the same
  thing.
