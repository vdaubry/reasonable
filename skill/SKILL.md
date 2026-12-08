---
name: walkthrough
description: Explain a codebase as animated, step-by-step walkthroughs that a reader advances with Space, the way a senior engineer onboards a newcomer. Two procedures. "survey" maps the project and lists the topics worth a walkthrough. "walkthrough <topic>" researches one topic in the code and builds its walkthrough. Use when asked to document, explain or map a codebase or one of its subsystems this way.
---

# Walkthrough

You produce documentation for a codebase in one specific form: a full-screen figure that starts almost
empty and builds up one step at a time, with a one- or two-sentence caption per step, in the voice of a
senior engineer talking to a peer. The reader presses Space to advance and ← to go back. There is no
side panel, no code on screen, no play button. Every step carries invisible `file:lines` references:
they are how you prove a caption is true, and what a later chat feature will be grounded on.

The engine, the stylesheet and the checks are in this folder and are fixed. Your work is the research,
the story, the content files and looking at the result until it is right.

## Which procedure

- The request says `survey`, or asks to map the project or list its topics: procedure 1.
- The request names a topic (an id from the catalogue, or a sentence): procedure 2.
- The request names nothing: run the survey if `OUT/topics.json` does not exist; otherwise list the
  catalogue, say which topics are built, and ask which one to build.

## Paths

- `SKILL` = the folder that contains this file.
- `PROJECT` = the repository being explained (normally the current directory).
- `OUT` = `PROJECT/walkthroughs` unless the user names another folder.

```
OUT/
  topics.json          the catalogue (written by survey)
  index.html           the map: itself a short walkthrough (written by survey)
  content/             the map's content files
  <topic-id>/          one self-contained folder per topic (written by walkthrough <topic>)
    content/00.js …    what you author
    storyboard.md      your plan for this topic
    index.html engine.js style.css helpers.js     written by the build
    walkthrough.json   written by the build: every step with its caption, elements and refs
    facts.md           written by the build: one line per claim, with its refs
```

Write only inside `OUT`. Never commit, never change any other file of the project. Requirements:
Node 22 or later, git, and Chrome or Chromium for the screenshots (`CHROME=/path/to/chrome` if it is
not found). No package to install, no network.

## The rules

These are the product. A walkthrough that breaks one of them has failed, whatever the checks say.

1. **The reader is a senior engineer who joined the project today.** Do not explain what a queue or a
   socket is. Do explain what this system decided, and what happens in the awkward cases.
2. **Start almost empty.** The first screen has at most five elements. A step adds at most seven.
3. **Build up.** Each new element arrives with why it appears now and how it relates to what is
   already on screen. One or two sentences per step, 45 words at most.
4. **Goals first.** Say what the system is trying to achieve and what would go wrong otherwise. Code is
   the evidence, kept in the references, never the subject of the sentence.
5. **Motion only when it encodes a fact**: a request travelling, a queue filling, a state changing,
   output being held back. No decoration.
6. **The reader owns time.** No autoplay. Every step rewinds exactly.
7. **Never pretend the system is simpler than it is.** Start simple, then add each real complication,
   one at a time, until the whole truth is on screen. If something cannot be determined from the code,
   say so in the caption instead of smoothing it over.
8. **A "why" needs a source.** State a reason as fact only when a comment, a test name, a doc or a
   commit message gives it. Otherwise leave the reason out, or write "likely reason:" in the caption.
   Reconstructing intentions from the shape of the code produces confident nonsense.
9. **Nothing private on the page**: no secrets, no e-mail addresses, no prompt or persona text quoted
   from the project.

## Procedure 1: survey

Goal: a fixed catalogue of topics, and a map that introduces the system in about a dozen steps.

1. Read the project's own documentation first (README, docs folder, agent instruction files), then
   the entry points and the top-level folder structure. Read code wherever a doc is vague. Docs go
   stale: when a doc and the code disagree, the code wins, and note the disagreement for your report.
2. Choose 5 to 12 topics. A topic is a part of the system that a newcomer must understand to work on
   it, answerable as a story: "how a request becomes a response", "how a scheduled job becomes a run",
   "what happens on restart". Not a folder listing, not one topic per module. The catalogue is the unit
   of documentation: one canonical walkthrough per topic, regenerated in place. If `OUT/topics.json`
   already exists, keep its ids and change the list only where the code changed; say what you changed.
3. Write `OUT/topics.json`:
   ```json
   { "project": "name", "commit": "abc1234",
     "topics": [ { "id": "scheduler", "title": "How a scheduled job becomes a run",
                   "goal": "One line: what the reader can do after it.",
                   "entry": ["src/scheduler/scheduler.ts", "docs/scheduler.md"] } ] }
   ```
   `id` is a short lowercase folder name. `entry` lists the two to five files where research starts.
4. Author the map as a short walkthrough in `OUT/content/` (one chapter, 8 to 15 steps), following
   procedure 2 from step 3 onwards with `OUT` as the folder. It builds the system up from what it is
   for, to its main parts and what flows between them. By its last step, one box per topic is on
   screen, each with `href: '<topic-id>/index.html'`. The build shows a box as a link only when its
   target exists, so topics not built yet stay plain boxes.
5. Report the catalogue to the user and ask which topic to build first. Do not build topics unasked.

## Procedure 2: walkthrough <topic>

The topic is an id from `OUT/topics.json`, or a sentence from the user when no survey was run (then
pick a short id yourself). The folder is `OUT/<topic-id>/`. If it already exists you are regenerating
it in place: keep what is still true, do not create a second folder.

1. **Pin the commit.** `git -C PROJECT rev-parse --short HEAD`. Every reference is checked against that
   commit. If the project is not under git, use the literal `worktree`.

2. **Research in the code.** Start from the topic's entry files and follow the calls. Read the files
   yourself, whole where they are central. Keep a list of facts as you go, each with `file:lines`:
   what triggers what, in which order, what is stored where, every early return, every failure path,
   every constant with a unit. Look for the "why" in comments, test names, docs and `git log -S`; note
   its source. If you delegate reading to helper agents, treat what they return as leads and re-read
   every cited line before it reaches a caption: in the first build, all three factual errors came
   from sentences resting on a helper's summary.

3. **Read `SKILL/reference/authoring.md` in full**, then **write `storyboard.md`** in the topic
   folder before any content. The storyboard needs the node kinds and the token model, so the
   reference comes first. It is your plan: you need not keep it in sync after the build. It is short:
   - the one question the walkthrough answers, and the three to six things the reader must know by
     the end;
   - chapters, in order. Chapter 1 is the simplest true end-to-end path. Each later chapter adds one
     real complication to the picture the reader already has. A small topic is one or two chapters,
     10 to 20 steps; a large one is rarely above eight chapters and 70 steps;
   - for each chapter, the representation (section "Choosing a representation" of the reference)
     and one line per step: what appears or changes, the claim, the refs.
   Vary the representation with what the chapter has to show. Do not use one diagram type throughout.

4. **Author the content.** Write `content/00.js` (title, commit, shared path prefixes) and one file
   per chapter (`01.js`, `02.js`, …).

5. **Build.** From `PROJECT`:
   ```
   node SKILL/scripts/build.mjs OUT/<topic-id>
   ```
   (add `--src <repo>` when the project is not the current directory). The build fails, and writes
   nothing, if a gate is broken or a reference does not exist at the pinned commit:

   | Gate | Limit |
   |---|---|
   | elements on the first screen | at most 5 (boxes, arrows and tokens all count) |
   | new elements in one step | at most 7, counted the same way (an element already shown in an earlier chapter is not new) |
   | caption | at most 45 words |
   | references | every step has at least one; file and line range exist at the commit |
   | every element | is shown by some step |
   | every step | changes the picture, or plays a motion |
   | states | a state or edge kind must exist for that kind of element |
   | steps in a chapter | warning above 12 |

   When a gate fails, fix the content: split the step, cut the sentence, remove the unused element.
   Never work around a gate (for example by hiding an element to show it again). If you believe a
   gate is wrong for this case, stop and say so in your report.

6. **Look at it.** This step is not optional and not delegable to the checks.
   ```
   node SKILL/scripts/audit.mjs OUT/<topic-id>
   node SKILL/scripts/shoot.mjs OUT/<topic-id> /tmp/shots-<topic-id>
   ```
   Both can be run from anywhere. `audit` must report `rewind: ok` and `console: clean`. Its layout
   list is narrow: boxes or labels that overlap, leave the figure or overflow their box. It does not
   see an unreadable colour, an arrowhead pointing the wrong way, an arrow through a box, or an
   element in the wrong place: in the first cold run it flagged nothing while seven real problems
   were on screen. `shoot` writes one PNG per step (a step id such as `2.4`, or a chapter number,
   limits it; `--wait 450` catches a step mid-transition, which is how you confirm a motion really
   plays). Open the screenshots and look at every step at least once. Look for: text cut off or outside its box;
   an arrow crossing a box or a label; two labels on top of each other; an element that appears far
   from what it relates to; a step where the eye does not know where to go; a step where nothing
   seems to change; a caption that describes something not on screen. Fix the content, rebuild, shoot
   the changed steps again. Expect three or more rounds: layout is where most of the time goes.

7. **Check the facts.** From `PROJECT`:
   ```
   node SKILL/scripts/spot.mjs OUT/<topic-id> 25
   ```
   (`--src <repo>` as for the build) prints 25 random claims, all of them if there are fewer, with
   the code they cite. A claim is a step's caption **and the labels that step puts on screen**
   ("every 30 s" on a box is a claim). Re-read each against its lines as a sceptical reviewer would.
   A claim holds only if the cited lines show it; if they stop just short of it, widen or add the
   reference. Excerpts longer than 60 lines are cut, and say so: read the rest yourself. Correct what
   does not hold, rebuild, shoot the steps you changed, and keep the count for your report.

8. **Refresh the map.** If `OUT/content/` exists, run `node SKILL/scripts/build.mjs OUT` so the
   topic's box becomes a link.

9. **Report** to the user: where the page is (`OUT/<topic-id>/index.html`, it opens from disk);
   chapters and steps; the spot-check result (held / corrected, and what was wrong); anything the
   code did not let you determine; where docs and code disagree; the weakest two or three steps.

## Lessons from the first build

- **Where errors come from.** Sentences written from a summary instead of from the lines; recap
  captions that generalise ("both treat X the same" was false for one of the two); descriptions of
  parts at the edge of the topic that were read less carefully. Spot-check those first.
- **Captions grow.** The first version had captions up to 68 words. Past 45 the caption no longer
  fits comfortably and stops being a caption. When a step needs more words, it is two steps.
- **Trimming creates errors.** Cutting a caption to fit the limit removes the qualifier that made it
  true ("runs still running are marked interrupted" was false once "except background jobs" had been
  cut). Re-read the claim against the code after every cut, or split the step instead.
- **A chapter that only reveals and dims is a weak chapter.** The good ones had something that moved
  for a reason: a token travelling through the parts, a queue slot filling, a bar growing to a limit.
  If a chapter is a list, ask what changes over time in it, and show that.
- **Put a box where it will stay.** An element introduced in chapter 1 keeps its id in later
  chapters; if its position changes between chapters it visibly moves, which is good when the move
  means something and noise when it does not.
- **Leave room for arrows.** Most layout rounds were spent on arrow labels colliding with boxes and
  on text too long for its box. Leave 60 px or more between boxes that an arrow with a label joins.
- **Tokens sit on boxes on purpose**; the audit does not flag that. Everything else it flags deserves
  a look, though not every flag is a real problem.
- **Screenshots must be taken in real time.** `shoot` does that. A headless capture with a
  virtual-time budget comes out blank on these pages.
- **Length.** The first full subsystem came out at 11 chapters and 91 steps, about 45 minutes of
  reading, which is too long for one sitting. Prefer several topics to one long walkthrough.
