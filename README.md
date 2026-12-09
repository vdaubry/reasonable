# walkthrough

An agent skill that explains a codebase the way a senior engineer onboards a newcomer: a full-screen
figure that starts almost empty and builds up one step at a time, a one- or two-sentence caption per
step, Space to advance, ← to rewind. Static HTML, works offline, no dependencies.

There is no code on screen. Every step still carries its `file:lines` references, invisibly: in
`walkthrough.json` next to the page and as `data-*` attributes on the elements. They are how a caption
is checked, and what the chat is grounded on: served by `skill/scripts/serve.mjs`, the same pages let
the reader click any box, arrow or caption and ask a question about it.

This repository is the process, packaged: the engine (17 kinds of element, arrows, states, change
marks, motion), the rules, the content format and the checks. The agent writes the story and places
every box by hand; only the small figures inside chat answers are laid out automatically.

"walkthrough" is a working name. To rename: change `name:` in `skill/SKILL.md` and the folder name
you install under. Nothing in the scripts depends on the name.

## Install

The skill is the `skill/` folder. Requirements on the machine that runs it: Node 22 or later, git,
and Chrome or Chromium for the screenshot checks.

**Claude Code** (personal skill, all projects). Exercised on 08/12/2026 with Claude Code 2.1 run
headless (`claude -p "/walkthrough map"`), the skill linked at project level, on three codebases:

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

Any other agent: tell it to read `skill/SKILL.md` and follow one of the three procedures.

## The three procedures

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

**impact \<spec file | pull request | commit range\>** explains a change to an engineer who knows the
system and will not read the code: which areas it reaches (the map, with the touched areas marked),
then one chapter per area that behaves differently, drawn as today's picture with what the change
adds (+), alters (~) and removes (−), and a last chapter "Before merging" / "Before building": one
row per thing to check, each marked covered, open or in conflict with existing code. It writes
`walkthroughs/changes/<name>/`, same contents as a walkthrough.

The skill never commits and never touches other files of the project.

## Where the output lives

Everything is written to one folder inside the project: `walkthroughs/` by default, or any folder
you name in the request ("... into docs/explained"). Nothing is written outside it; screenshots and
other working files go to the system's temporary folder.

The folder is meant to be committed. A walkthrough costs minutes and tokens to build and about
200 KB to store, and each one records the commit it was built from, so a teammate opens it instead of
building it again. Every file in the folder is part of the result: there is no scratch to leave out.
It is plain static files, so it can also be published as it is (GitHub Pages, any static host).

To keep it on your machine only, for instance in a clone of a project you are just reading, add the
folder to `.git/info/exclude` (or to `.gitignore`).

## The chat

```
node skill/scripts/serve.mjs <project>/walkthroughs --src <project>     # then http://127.0.0.1:4173/
```

Clicking a box, an arrow or the caption opens a panel on the right. The page sends three things with
the question: the walkthrough, the step on screen, the element clicked. The server adds the caption
and the code that step cites, and starts Claude Code in the project with three read-only tools (Read,
Grep, Glob; it cannot write, run a command or read outside the project). The answer is a few
sentences with their sources. When the answer is a structure (a path, a sequence of calls), the model
adds a figure as a list of nodes and arrows with no coordinates; `skill/chat/fig.js` lays it out with
the walkthrough's own kinds, states and change marks and opens it over the stage. Links in an answer
point at elements on screen or jump to a step.

Measured on three codebases with Sonnet at low effort: about 5 s for a text answer, 10 to 15 s with a
figure or a question that needs several files. It needs the `claude` CLI, signed in, on the machine
that holds the code (`remote=host:dir` on a mount answers from another machine over ssh). The server
listens on 127.0.0.1 and has no accounts: do not expose it.

## The scripts

Plain Node, no dependencies, no network. All take a walkthrough folder.

| Script | Does |
|---|---|
| `build.mjs <dir> [--src <repo>]` | runs the gates, checks every reference at the pinned commit, writes the page, `facts.md`, `walkthrough.json`. Writes nothing if anything fails. |
| `lint.mjs <dir>` | the gates alone: first screen ≤ 5 elements, ≤ 7 new elements per step, caption ≤ 45 words, every step has a reference and changes the picture, every element is used; warns above 12 steps in a chapter. |
| `audit.mjs <dir\|url>` | in headless Chrome: every step reached directly, forward, backward and by deep link is identical (fails otherwise); console clean (fails otherwise); overlaps and overflows listed for a human look. |
| `shoot.mjs <dir\|url> <outdir> [steps…]` | one PNG per step, taken in real time. |
| `spot.mjs <dir> [n] [seed] [--src <repo>]` | prints n random claims with the lines they cite, for the accuracy check. |
| `touch.mjs <OUT> <base>..<head> [--src <repo>]` | lays a range of commits over the map: areas touched with their files, tests, a watch list (migrations, dependencies, configuration, routes). |
| `serve.mjs <OUT> [--src <repo>] [--port] [--model] [--mount …]` | serves the pages with the chat. |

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
skill/reference/coldread.md  the brief for the fresh reader who checks the page before it ships
skill/engine/                engine.js, style.css, helpers.js, index.html (template)
skill/map/template.html      the map page (data is inlined by map.mjs)
skill/scripts/               map, tree, build, lint, audit, shoot, spot, touch, serve (+ load, files, cdp, audit-page)
skill/chat/                  the chat panel and the automatic layout of its figures
examples/orchestrator/       the converted example
NOTES.md                     how this was built, and what the first cold run taught
```
