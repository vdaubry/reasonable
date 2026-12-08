# walkthrough

An agent skill that explains a codebase the way a senior engineer onboards a newcomer: a full-screen
figure that starts almost empty and builds up one step at a time, a one- or two-sentence caption per
step, Space to advance, ← to rewind. Static HTML, works offline, no dependencies.

There is no side panel and no code on screen. Every step still carries its `file:lines` references,
invisibly: in `walkthrough.json` next to the page and as `data-*` attributes on the elements. They are
how a caption is checked, and what a chat feature can later be grounded on.

This repository is the process, packaged: the engine, the rules, the content format and the checks.
The agent still writes the story and places every box by hand. There is no component library and no
automatic layout yet; those are meant to come from what recurs across real runs.

"walkthrough" is a working name. To rename: change `name:` in `skill/SKILL.md` and the folder name
you install under. Nothing in the scripts depends on the name.

## Install

The skill is the `skill/` folder. Requirements on the machine that runs it: Node 22 or later, git,
and Chrome or Chromium for the screenshot checks.

**Claude Code** (personal skill, all projects) — path and symlink support confirmed in the Claude Code
skills documentation on 08/12/2026; not exercised by an interactive session on the build machine,
which has no `claude` CLI on its PATH:

```
ln -s "$PWD/skill" ~/.claude/skills/walkthrough
```

Then, in a session started in the project to explain: `/walkthrough map`, or
`/walkthrough <area>`. For one project only, link it to `<project>/.claude/skills/walkthrough`
instead.

**Codex CLI** — paths taken from OpenAI's skills documentation on 08/12/2026 (user skills in
`~/.agents/skills`, repository skills in `<repo>/.agents/skills`, symlinks followed); **not verified
by running it**: the build machine's Codex (0.170.0) serves a production system and was left alone.

```
mkdir -p ~/.agents/skills && ln -s "$PWD/skill" ~/.agents/skills/walkthrough
```

Then, in the project: `$walkthrough map`, or `$walkthrough <area>` (`/skills` lists what Codex
found). If the skill does not appear, restart Codex; if it still does not, check the
location against the current documentation: an older, empty `~/.codex/skills` folder also exists on
the build machine.

Any other agent: tell it to read `skill/SKILL.md` and follow one of the two procedures.

## The two procedures

**map** draws one picture of the whole project: its main areas, grouped the way the project itself is
cut (by product domain, by who uses it, by stage of the main flow). It starts from the project's own
documentation and falls back to a light survey of the tree; it does not read implementations. It
writes, under `walkthroughs/` in the project (another folder can be named):

- `map.json`: groups and areas (id, title, one line, paths, entry files, what it relies on).
  An area is the unit of documentation: one canonical walkthrough per area, regenerated in place;
  never one document per question.
- `index.html`: the map page, a treemap on one screen. A block per group, a cell per area, surface =
  measured lines of code, with the area's topics inside it as named chips. Pointing at an area names
  what it relies on; selecting it opens the area in place and lists the whole area and each topic,
  each opening its walkthrough or giving the command that builds it.

**walkthrough \<area\>** researches the area in the code, writes a storyboard, authors the content,
builds, looks at screenshots of every step and fixes them, spot-checks the claims, and leaves a
self-contained folder `walkthroughs/<area-id>/`:

| File | What it is |
|---|---|
| `index.html` + `engine.js`, `style.css`, `helpers.js` | the page; open it from disk |
| `content/*.js` | what the agent authored: nodes, edges, steps, captions, refs |
| `walkthrough.json` | every step: id, caption, elements shown / changed / hidden, refs; and the pinned commit |
| `facts.md` | one line per claim with its refs (what the spot-check samples) |
| `storyboard.md` | the agent's plan for the area |

The skill never commits and never touches other files of the project.

## The scripts

Plain Node, no dependencies, no network. All take a walkthrough folder.

| Script | Does |
|---|---|
| `build.mjs <dir> [--src <repo>]` | runs the gates, checks every reference at the pinned commit, writes the page, `facts.md`, `walkthrough.json`. Writes nothing if anything fails. |
| `lint.mjs <dir>` | the gates alone: first screen ≤ 5 elements, ≤ 7 new elements per step, caption ≤ 45 words, every step has a reference and changes the picture, every element is used; warns above 12 steps in a chapter. |
| `audit.mjs <dir\|url>` | in headless Chrome: every step reached directly, forward, backward and by deep link is identical (fails otherwise); console clean (fails otherwise); overlaps and overflows listed for a human look. |
| `shoot.mjs <dir\|url> <outdir> [steps…]` | one PNG per step, taken in real time. |
| `spot.mjs <dir> [n] [seed] [--src <repo>]` | prints n random claims with the lines they cite, for the accuracy check. |

Keys in the page: Space or → next, ← back, ↓ ↑ chapters, `R` replay the motion, `?` help. Every step
has its own URL, `#chapter.step`.

## The example

`examples/orchestrator/` is the first walkthrough, converted to this form: 11 chapters, 94 steps. Open
`examples/orchestrator/index.html`.

> **It is derived from a private codebase and must be replaced before this project is ever made
> public.** Its captions describe that codebase and its references point into it.

Rebuilding it needs that codebase at commit `bfe3227`:
`node skill/scripts/build.mjs examples/orchestrator --src /path/to/that/repo`. The audit and the
screenshots work without it.

## Layout of this repository

```
skill/SKILL.md               the procedure the agent follows
skill/reference/authoring.md the content format, the representations, layout guidance
skill/engine/                engine.js, style.css, helpers.js, index.html (template)
skill/map/template.html      the map page (data is inlined by map.mjs)
skill/scripts/               map, build, lint, audit, shoot, spot (+ load, cdp, audit-page)
examples/orchestrator/       the converted example
NOTES.md                     how this was built, and what the first cold run taught
```
