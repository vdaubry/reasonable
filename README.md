# Reasonable

Make any codebase easy to reason about.

Reasonable is a skill for coding agents (Claude Code, Codex). You run it inside a project and it
produces three things, as plain HTML pages you open in a browser:

- **A map**: one picture of the whole project, its main areas named the way the team would name them.
- **A walkthrough of an area**: a figure that starts almost empty and builds up one step at a time,
  with one or two sentences per step. Space to advance, ← to go back. No code on screen.
- **The impact of a change**: the same kind of walkthrough for a spec, a pull request or a range of
  commits. Which areas it touches, what behaves differently, what to check before merging.

With the small chat server running (step 6 below), you can click a box, an arrow or the caption on
any page and ask a question about it.

## Quick start

**You need:** Node 22 or later, git, Chrome or Chromium, and Claude Code signed in (for Codex, see
[Other agents](#other-agents)).

**1. Get it.**

```
git clone https://github.com/vdaubry/reasonable.git ~/reasonable
```

**2. Install the skill** (a link, nothing is copied; `git pull` in `~/reasonable` updates it).

```
mkdir -p ~/.claude/skills
ln -s ~/reasonable/skill ~/.claude/skills/reasonable
```

**3. Draw the map.** Start Claude Code in the project you want explained and type:

```
/reasonable map
```

When it finishes, open `reasonable/index.html` in your browser.

**4. Explain one area.** Each area on the map shows its command. For an area called `memory`:

```
/reasonable memory
```

Reload the map: the area now opens its walkthrough.

**5. Explain a change.** Give it a pull request number, a spec file or a range of commits:

```
/reasonable impact 1043
/reasonable impact docs/specs/tag-categories.md
/reasonable impact main..my-branch
```

**6. Ask questions on the pages** (optional). Run this from the project, then open the address it
prints:

```
node ~/reasonable/skill/scripts/serve.mjs reasonable --src .
```

### What a run costs

Measured on three codebases (one TypeScript, two Rails) with Claude Opus, at list price. A smaller model costs about a third; in the one comparison made, Sonnet was as accurate
as Opus and Haiku was not.

| Run | Time | Cost |
|---|---|---|
| Map | 2 to 4 minutes | about $1 to $1.50 |
| Walkthrough of one area | 15 to 40 minutes | $5 to $10 |
| Impact of one change | 10 to 40 minutes | $6 to $10 |
| One question in the chat | 5 to 15 seconds | not measured |

Each run ends by reporting its own total, such as `Run: 4.2M tokens (3.9M cache read, 180k cache write), 38 min`: every token the
agent processed (input, cache and output, sub-agents included), read from the session log Claude Code
or Codex keeps, and the time it took. The breakdown is saved as `usage.json` in the run's folder.

### Let your agent install it

Paste this to your coding agent:

```
Install Reasonable for me by following the instructions in
https://raw.githubusercontent.com/vdaubry/reasonable/main/AGENTS.md
```

[`AGENTS.md`](AGENTS.md) is written for agents: the same steps as above, with the checks to run
before and after. Codex and Claude Code also read it by themselves when they are started in a clone
of this repository.

### Other agents

- **For one project only:** link the skill to `<project>/.claude/skills/reasonable` instead of your
  home folder.
- **Codex CLI:**

  ```
  mkdir -p ~/.agents/skills
  ln -s ~/reasonable/skill ~/.agents/skills/reasonable
  ```

  Restart Codex, then type `$reasonable map` in your project. **Codex will ask to run the page
  checks outside its sandbox: allow it.** The skill looks at screenshots of its own pages before it
  delivers them, and the headless Chrome that takes them cannot start inside the Codex sandbox,
  which blocks the local sockets Chrome needs.

  To never be asked, or to run Codex unattended, add a
  [rule](https://developers.openai.com/codex/rules) that lets those three scripts, and nothing
  else, run outside the sandbox:

  ```
  mkdir -p ~/.codex/rules
  cat > ~/.codex/rules/reasonable.rules <<EOF
  prefix_rule(
      pattern = ["node", [
          "$HOME/reasonable/skill/scripts/shoot.mjs",
          "$HOME/reasonable/skill/scripts/audit.mjs",
          "$HOME/reasonable/skill/scripts/map.mjs",
          "$HOME/.agents/skills/reasonable/scripts/shoot.mjs",
          "$HOME/.agents/skills/reasonable/scripts/audit.mjs",
          "$HOME/.agents/skills/reasonable/scripts/map.mjs",
      ]],
      decision = "allow",
      justification = "Reasonable's screenshot and page checks need headless Chrome",
  )
  EOF
  ```

  Run with Codex 0.170 on Linux. Not run yet: Codex on macOS.
- **Any other agent:** tell it to read `skill/SKILL.md` and follow one of its three procedures.

## How it works

The agent writes the story and places every box; this repository gives it the rest: a small drawing
engine (17 kinds of element, arrows, states, change marks, motion), the rules a page must follow, and
checks that refuse a page breaking them. Before a page ships, the agent looks at a screenshot of
every step, re-reads a sample of its own claims against the code, and has a reader with no context
go through the screenshots.

There is no code on screen, but every step carries the `file:lines` it rests on, in
`walkthrough.json` and as `data-*` attributes on the elements. That is how a caption is checked, and
what the chat reads before answering.

## The three procedures

**map** draws one picture of the whole project: its main areas, grouped the way the project itself is
cut (by product domain, by who uses it, by stage of the main flow). It starts from the project's own
documentation and falls back to a light survey of the tree; it does not read implementations. It
writes, under `reasonable/` in the project (another folder can be named):

- `map.json`: groups and areas (id, title, one line, paths, entry files, what it relies on).
  An area is the unit of documentation: one canonical walkthrough per area, regenerated in place;
  never one document per question.
- `index.html`: the map page, a treemap on one screen. A block per group, a cell per area, surface =
  measured lines of code, with the area's topics inside it as named chips. Pointing at an area names
  what it relies on; selecting it opens the area in place and lists the whole area and each topic,
  each opening its walkthrough or giving the command that builds it.

**walkthrough \<area\>** researches the area in the code, writes a storyboard, authors the content,
builds, looks at screenshots of every step and fixes them, spot-checks the claims, and leaves a
self-contained folder `reasonable/<area-id>/`:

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
`reasonable/changes/<name>/`, same contents as a walkthrough.

The skill never commits and never touches other files of the project.

## Where the output lives

Everything is written to one folder inside the project: `reasonable/` by default, or any folder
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
node skill/scripts/serve.mjs <project>/reasonable --src <project>     # then http://127.0.0.1:4173/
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
| `usage.mjs start\|end <dir>` | at the start and end of a run: totals the tokens and time it took, from the agent's own session log, into `<dir>/usage.json`. |

Keys in the page: Space or → next, ← back, ↓ ↑ chapters, `R` replay the motion, `?` help. Every step
has its own URL, `#chapter.step`.

## The example

`examples/orchestrator/` is the first walkthrough, converted to this form: 11 chapters, 94 steps. Open
`examples/orchestrator/index.html`.

> **It is derived from a private codebase and must be replaced before this project is made
> public.** Its captions describe that codebase and its references point into it, so it cannot be
> rebuilt from here; the lint, the audit and the screenshots work without the code.

## Layout of this repository

```
skill/SKILL.md               the procedure the agent follows
skill/reference/authoring.md the content format, the representations, layout guidance
skill/reference/coldread.md  the brief for the fresh reader who checks the page before it ships
skill/engine/                engine.js, style.css, helpers.js, index.html (template)
skill/map/template.html      the map page (data is inlined by map.mjs)
skill/scripts/               map, tree, build, lint, audit, shoot, spot, touch, serve, usage (+ load, files, cdp, audit-page)
skill/chat/                  the chat panel and the automatic layout of its figures
examples/orchestrator/       the converted example
AGENTS.md                    instructions for a coding agent: installing it, using it, changing it
```

### Embed one walkthrough

Run `node skill/scripts/embed.mjs <trusted-walkthrough-folder> <snapshot.html>` to export the drawing, captions and renderer as one offline HTML file. Keep those exact bytes if links must survive later edits. The exporter loads authored JavaScript, just like the build command. Only run it on content you trust.

A host can load the export into an iframe with `sandbox="allow-scripts"` and supply its own sidebar. On iframe load, transfer a fresh `MessageChannel` port to that frame with `{type: "walk:connect", step: "1.1", element: ""}`. Send `walk:navigate` with the same step and optional element on the port to restore a selection. The viewer replies with `walk:selection` (step, element ID, kind, label, chapter, caption, refs and source commit) or `walk:error` for an unavailable target. Clicking only changes the selection. The host owns the snapshot identifier, storage, and any messages it sends.
