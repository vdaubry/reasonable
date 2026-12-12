---
name: reasonable
description: Document a codebase for a senior engineer in two forms. "map" draws one picture of the whole project, its main areas grouped the way the project itself is cut, each area selectable. "walkthrough <area>" researches one area in the code and builds an animated, step-by-step walkthrough the reader advances with Space, the way a senior engineer onboards a newcomer. "impact <spec file or pull request>" shows, in the same form, what a change does to the system: which areas it reaches, what each gains, loses or does differently, and what to check before saying yes. Use when asked to map, document or explain a codebase or one of its subsystems this way, or to explain the impact or blast radius of a spec, a pull request or a range of commits.
---

# Walkthrough

You produce documentation for a codebase in one specific form: a full-screen figure that starts almost
empty and builds up one step at a time, with a one- or two-sentence caption per step, in the voice of a
senior engineer talking to a peer. The reader presses Space to advance and ← to go back. There is no
side panel, no code on screen, no play button. Every step carries invisible `file:lines` references:
they are how you prove a caption is true, and what the chat is grounded on when the reader opens the
page through `scripts/serve.mjs` and clicks an element to ask about it (see "Reading with a chat").

The engine, the stylesheet and the checks are in this folder and are fixed. Your work is the research,
the story, the content files and looking at the result until it is right.

## Which procedure

- The request says `map` (or `survey`), or asks to map the project or list its areas: procedure 1.
- The request names an area (an id from the map, or a sentence): procedure 2.
- The request says `impact`, or asks what a spec, a pull request or a range of commits changes,
  touches or risks: procedure 3.
- The request names nothing: draw the map if `OUT/map.json` does not exist; otherwise list its areas,
  say which have a walkthrough, and ask which one to build.

## Paths

- `SKILL` = the folder that contains this file.
- `PROJECT` = the repository being explained (normally the current directory).
- `OUT` = `PROJECT/reasonable` unless the user names another folder.

```
OUT/
  map.json             the map: groups, areas, their topics, what each relies on (you write it, procedure 1)
  index.html           the map page, one picture (written by map.mjs from map.json)
  <area-id>/           one self-contained folder per area (written by walkthrough <area>);
                       <area-id>--<topic>/ when the walkthrough covers one topic of the area
    content/00.js …    what you author
    storyboard.md      your plan for this area
    index.html engine.js style.css helpers.js     written by the build
    walkthrough.json   written by the build: every step with its caption, elements and refs
    facts.md           written by the build: one line per claim, with its refs
  changes/<name>/      one folder per impact walkthrough (procedure 3), same contents, plus
                       spec.md when the change is a spec
  map.data.json        written by map.mjs: the measured map, read by impact walkthroughs
  usage.json           in the run's folder (OUT for a map): what the last run took, written by usage.mjs
```

Write only inside `OUT`. Never commit, never change any other file of the project (not its
`.gitignore` either: whether `OUT` is committed is the user's choice, and every file in it is meant to be). Requirements:
Node 22 or later, git, and Chrome or Chromium for the screenshots (`CHROME=/path/to/chrome` if it is
not found). No package to install, no network.

**In a sandbox (Codex).** `shoot.mjs`, `audit.mjs` and `map.mjs --shoot` start headless Chrome, and
Chrome cannot start inside Codex's sandbox. Run those three commands outside the sandbox: ask for
escalated permissions for the command, and call it alone, as `node <absolute path of the script>
<arguments>`, with no `cd`, pipe, redirection, variable in front (`CHROME=…`) or other command on the
same line, so that one approval or one rule covers it. This holds for every run of them, the last
one after your final edits included. If Chrome still cannot start, stop and tell the user why. A page whose screenshots nobody looked
at is not finished: never deliver it as done.

## What a run takes

Every run tells the user how many tokens it took and how long. You cannot see your own usage: the
script reads it from the session log the agent you run in keeps.

- **First command of the run**, as soon as you know its folder (`OUT` for a map, `OUT/<area-id>`
  for a walkthrough, `OUT/changes/<short-name>` for an impact: choose the short name now):
  ```
  node SKILL/scripts/usage.mjs start <folder>
  ```
- **Last command of the run**, after every other one, the cold reader's return included, just
  before the report:
  ```
  node SKILL/scripts/usage.mjs end <folder>
  ```
  It prints one line, such as `Run: 4.2M tokens (3.9M cache read, 180k cache write), 38 min`: every token processed between the two
  commands (input, cache and output, sub-agents included) and the time in between. Start your report
  with that line as printed. The breakdown stays in `<folder>/usage.json`. The page shows the
  same figures under its **Run** button: `end` writes them to `<folder>/run.js` (no session id), and
  `embed.mjs` carries them into the export. When it says
  `tokens unknown`, report that: never estimate a number yourself.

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
10. **The figure shows what the caption says.** Read each caption clause by clause: every clause
    must point at something the reader can see in this step (an element that appears, changes
    state, moves, or is marked). A clause with nothing to point at is cut, moved to the step that
    shows it, or given an element. A caption that says more than its figure is a paragraph with a
    decoration above it.
11. **Plain words on the boxes.** Name an element the way the team says it aloud ("Sign-in check",
    "Completion gate"). A class name is a name and may be the label. A method, an action, a
    parameter or a condition is not: it goes in the sublabel when the reader would search for it,
    and nowhere otherwise. No framework jargon in a caption (write "the list of fields the form may
    send", not "the permit list"; "created without raising on failure", not "non-bang create"). At
    most two identifiers in a caption.
12. **Define on first use, in the step that shows it.** A term that comes from the spec, the pull
    request or the customer ("phase 2", "the gate", a client's name, an example value on a token) is
    introduced by the caption of the step where it first appears, in a few words. Never refer to
    something a later chapter explains.
13. **One name per thing.** The table is `taggings`, the form says "tags", the spec says "answers":
    pick one, in the storyboard, and use it on every box and in every caption. The name the code
    uses appears once, as the sublabel of the element that is that thing. The same holds for people
    ("team manager", never also "local manager" and "scoped manager"). The word list in
    `H.meta({ words })` makes the build refuse the names you gave up.

## Procedure 1: map

Goal: one picture of the whole project that a newcomer reads in a minute. It names the main areas
the way the project's own people do, grouped on one screen. The page is a treemap: one block per
group, one cell per area, each cell's surface its lines of code, and inside each cell the area's
topics by name. The script measures the sizes; you name and place the areas and name their topics. Nothing is animated and nothing is explained step by step: a map is cartography, not a
walkthrough. Each area is the unit of documentation: it gets one walkthrough, built on request.

The rules above about steps and captions are for walkthroughs. Of them, the map keeps 1, 7, 8 and 9.

1. **Look at the structure, not the content.** From `PROJECT`:
   ```
   node SKILL/scripts/tree.mjs
   ```
   (add `--src <repo>` when the project is not the current directory). It prints the documentation
   as a table of contents (every doc file with its headings) and the code as a folder tree with
   sizes and file names; tests and generated files are already left out. This output is your whole
   input. Do not open source files, and do not read the body of the docs: a map made from names is
   made in a minute, and reading does not make its names better. Open one file only when a name in
   the tree tells you nothing and the area is large.

2. **Take the cut from the project, in this order.**
   - **Its documentation, when it has some.** The way a team files and titles its docs is the way
     it thinks about its own system. A folder of one-document-per-subsystem, or the sections of an
     architecture page, is a ready list of areas: take it. Folders that sort docs by kind (guides,
     reference, operations) say nothing about the system: look inside them.
   - **Its folders, when they name the domain.** A source folder per subsystem or per package is the
     next best list. Sizes tell you what is an area and what is a detail.
   - **The names inside, when the folders are the framework's.** Many frameworks impose their own
     folders (one for models, one for controllers, one for views, and so on). Those folders are the
     same in every project and say nothing about this one. Then read the file names inside them:
     namespaces and sub-folders first, then the entities, then the routes or screens. The nouns that
     come back across several technical folders are the areas. Such an area lists patterns in
     `paths` (step 3), because its files are spread over the technical folders.
   - **Thin evidence.** With no docs and few telling names, make fewer, larger areas rather than
     guessed ones, and say in your report that the map rests on little.

3. **Name it the way its people would.** 5 to 20 areas, in 2 to 7 groups.
   - An **area** is one subsystem, large enough to deserve its own walkthrough: not one per folder
     and not a question. Use the project's own word for it, the one in its docs or its tree.
   - A **group** gathers areas that one team could own. The test for a group name: if this project
     had several teams, each in charge of part of it, what would the teams be called? A second test:
     would someone here say "I am working on ⟨name⟩ this week"? A name that fails both is an
     architecture role, true of any software and telling nothing about this one. The script refuses
     the common ones.
   - At most one group may be a technical catch-all for what every other part stands on (storage,
     configuration, deployment, observability). Give it the project's own word if it has one.
   - A **topic** is one thing inside an area that a newcomer would ask to be walked through on its
     own. Give each area 3 to 6 of them (2 when the area is very small), 4 words at most each.
     When the area has a doc, its headings in step 1's output are the candidates: keep the ones
     that name a part or a behaviour of the area, cut each down to its subject, and drop the
     headings every document has. When it has no doc, take them from the names of its sub-folders
     and files, said in plain words: what that code is for, never the file's own name. Topics say
     what is inside an area; they are not a second level of folders, and they carry no size.
   - Do not copy names from this file or from another project: every name comes from what step 1
     printed. For each area, `from` records which doc file or folder gave it its name.
   - Supporting code that is nobody's subsystem (scripts, tooling, generated files) goes in `ignore`.
     Tests are already off the map.

   Write `OUT/map.json`. If it already exists, keep its ids and change only what changed in the
   project; say what you changed.
   ```json
   { "project": "name", "commit": "abc1234",
     "tagline": "what the system is, in one line (12 words at most)",
     "by": "how the groups are cut, in a few words",
     "intro": "One or two sentences: how the groups relate (40 words at most).",
     "ignore": ["scripts/", "tools/"],
     "groups": [
       { "title": "<group>", "line": "<what this group is, 12 words at most>",
         "areas": [
           { "id": "<short-lowercase-id>", "title": "<area, 4 words at most>",
             "line": "<what it is for, 14 words at most>",
             "from": "<the doc file or folder the name comes from>",
             "topics": ["<topic, 4 words at most>", "<topic>", "<topic>"],
             "walkthrough": "<the question its walkthrough will answer>",
             "paths": ["<folder/>", "<file>", "<pattern with * or **>"],
             "entry": ["<one to five files where the walkthrough's research will start>"],
             "uses": ["<id of another area it relies on>"] } ] } ] }
   ```
   - `paths`: a folder (ending in `/`), a file, or a pattern (`*` is anything but a slash, `**` is
     anything). Every file goes to the area with the longest matching path; the script counts files
     and lines from them.
   - `uses`: only where the docs' table of contents or the tree makes the relation plain. Leave it
     out when you do not know. A relation you guessed is worse than none.

4. **Build it and look at it.** From `PROJECT`:
   ```
   node SKILL/scripts/map.mjs OUT --shoot /tmp/map-shots
   ```
   (add `--src <repo>` when the project is not the current directory). The script fails, and writes
   nothing, when a limit is broken, a group name is an architecture role, a path matches no file,
   an entry or `from` file does not exist, a topic is a file name or a heading every document has,
   or the areas cover less than 70% of the code that is neither tests nor in `ignore`. It prints the size of every area
   and the largest folders assigned to nothing: give each of those to an area, or to `ignore`. An
   area far larger than the others is usually two areas; one of a few hundred lines is usually a
   part of another. Open `map.png` and `map-open.png` (one area opened, listing its topics). Every area must have room
   for its name (the script reports those that do not: shorten the title, or merge a very small
   area into a neighbour). Read the topics of each area as a list: someone who knows the project
   should recognise the area from them. Check that a person who knows the project would
   recognise it, and that nothing they would name first is missing.

5. **Report** to the user, after `usage.mjs end` (section "What a run takes"), starting with its
   line: where the page is (`OUT/index.html`, it opens from disk); the groups,
   areas and topics; how many areas took their topics from a doc's headings and how many from file
   names; what the cut is based on (docs, folders, or names inside framework folders) and how
   solid that evidence is; what is off the map and why; where docs and tree disagree. Then ask which area to build first. Do not build one unasked.

## Procedure 2: walkthrough <area>

The area is an id from `OUT/map.json` (its `walkthrough` line is the question to answer, its `entry`
files are where to start), or a sentence from the user when there is no map (then pick a short id
yourself). The folder is `OUT/<area-id>/`. When the request adds one of the area's topics
(`walkthrough <area> "<topic>"`), the walkthrough covers that topic alone, starting from the same
entry files, and its folder is `OUT/<area-id>--<topic in lowercase, words joined by hyphens>/`:
use that folder wherever the steps below say `OUT/<area-id>`. If it already exists you are regenerating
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
   - the word list (rule 13): the six to twelve things and people this walkthrough talks about, each
     with the one name you will use, what it means in five words, and the other names it goes by in
     the code, the spec or the team's speech, which you will not use;
   - chapters, in order. Chapter 1 is the simplest true end-to-end path. Each later chapter adds one
     real complication to the picture the reader already has. A small topic is one or two chapters,
     10 to 20 steps; a large one is rarely above eight chapters and 70 steps;
   - for each chapter, the representation (section "Choosing a representation" of the reference)
     and one line per step: what appears or changes, the claim, the refs.
   Vary the representation with what the chapter has to show. Do not use one diagram type throughout.

4. **Author the content.** Write `content/00.js` (title, commit, the word list, shared path
   prefixes) and one file per chapter (`01.js`, `02.js`, …).

5. **Build.** From `PROJECT`:
   ```
   node SKILL/scripts/build.mjs OUT/<area-id>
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
   | words | a name the word list gave up appears in no caption and on no label |
   | steps in a chapter | warning above 12 |

   When a gate fails, fix the content: split the step, cut the sentence, remove the unused element.
   Never work around a gate (for example by hiding an element to show it again). If you believe a
   gate is wrong for this case, stop and say so in your report.

6. **Look at it.** This step is not optional and not delegable to the checks.
   ```
   node SKILL/scripts/audit.mjs OUT/<area-id>
   node SKILL/scripts/shoot.mjs OUT/<area-id> /tmp/shots-<area-id>
   ```
   Both can be run from anywhere. `audit` must report `rewind: ok` and `console: clean`. Its layout
   list is narrow: boxes or labels that overlap, leave the figure or overflow their box. It does not
   see an unreadable colour, an arrowhead pointing the wrong way, an arrow through a box, or an
   element in the wrong place: in the first cold run it flagged nothing while seven real problems
   were on screen. `shoot` writes one PNG per step (a step id such as `2.4`, or a chapter number,
   limits it; `--wait 450` catches a step mid-transition, which is how you confirm a motion really
   plays). Open the screenshots and look at every step at least once. Look for: text cut off or outside its box;
   an arrow crossing a box or a label; two labels on top of each other; an element that appears far
   from what it relates to; a box joined to nothing; a step where the eye does not know where to go; a step where nothing
   seems to change; a caption that describes something not on screen. Fix the content, rebuild, shoot
   the changed steps again. Expect three or more rounds: layout is where most of the time goes.

7. **Have it read cold.** Read `SKILL/reference/coldread.md`. Shoot every step once more, give
   the folder of screenshots and the brief from that file to a sub-agent with an empty context, and
   fix every item it returns the way the file says: draw it, move it, cut it or rename it. Wait for
   its report before doing anything else: a reader left running in the background while you finish
   reports on a page you have already declared done. This is
   the step that makes the page readable by someone who is not you. The first two walkthroughs of
   a change were built without it: a cold reader answered every question about them correctly and
   still found, in each, a dozen captions stating facts their figure did not show and the same
   thing under three names. Keep the counts (items returned, items fixed) for your report.

8. **Check the facts.** From `PROJECT`:
   ```
   node SKILL/scripts/spot.mjs OUT/<area-id> 25
   ```
   (`--src <repo>` as for the build) prints 25 random claims, all of them if there are fewer, with
   the code they cite. A claim is a step's caption **and the labels that step puts on screen**
   ("every 30 s" on a box is a claim). Re-read each against its lines as a sceptical reviewer would.
   A claim holds only if the cited lines show it; if they stop just short of it, widen or add the
   reference. Excerpts longer than 60 lines are cut, and say so: read the rest yourself. Correct what
   does not hold, rebuild, shoot the steps you changed, and keep the count for your report.

9. **Refresh the map.** If `OUT/map.json` exists, run `node SKILL/scripts/map.mjs OUT` so the
   area, or its topic, opens this walkthrough.

10. **Report** to the user, after `usage.mjs end`, starting with its line: where the page is
   (`OUT/<area-id>/index.html`, it opens from disk);
   chapters and steps; the cold read (who read, items returned and fixed); the spot-check result
   (held / corrected, and what was wrong); anything the
   code did not let you determine; where docs and code disagree; the weakest two or three steps.

## Procedure 3: impact <spec file | pull request | commit range>

The reader is an engineer who knows this system and knows nothing of the change. For a pull request,
they will read its description and not its code: they assume the code is competently written, and
what they have to decide is whether its consequences are acceptable. For a spec, they have to decide
whether it can be built as written. In ten minutes the page must tell them which areas the change
reaches, what each one gains, loses or does differently, and what to check before saying yes.

It is a walkthrough, built with the same engine, with these differences in the rules:

- **Start from what the reader knows**, not from an empty screen (this replaces rule 2). Chapter 1
  opens on the project's map. Every later chapter opens on the part of an area the change touches,
  as it is today.
- **One change per step, and its consequence.** The mark on the element says what happened to it
  (added, changed, removed). The caption says what the system does differently because of it. "Adds
  a nullable column to tags" is the diff. "A tag can now belong to a category, and every existing
  tag starts without one" is the impact. Write the second.
- **Say what does not change** wherever the reader would otherwise worry: the query that still
  works, the caller that needs no edit, the data that is not migrated.
- **Colour keeps one meaning.** Green, amber and red marks say what the change does to an element.
  Red otherwise means refused, failed or in conflict: never use a red token or a red state for an
  example or for emphasis. A refusal the change adds is an `exit` marked `new`.
- Rules 1 and 3 to 13 hold as written. Rules 12 and 13 matter more here than anywhere: the reader
  knows the system, not the vocabulary of the change, and a spec, a diff and a team each bring
  their own name for the same thing.

1. **The map first.** `OUT/map.json` and `OUT/map.data.json` must exist. If there is no map, run
   procedure 1. If only `map.data.json` is missing, run `node SKILL/scripts/map.mjs OUT`.

2. **Pin the change and lay it over the map.** The folder is `OUT/changes/<short-name>/`.
   - *A pull request or a range.* `head` is the tip of the change, `base` the commit it was branched
     from (for a merged pull request: the first parent of the merge commit, and `head` the merge
     commit). From `PROJECT`:
     ```
     node SKILL/scripts/touch.mjs OUT <base>..<head>
     ```
     prints the areas the diff touches with their files, the tests it changes, and a watch list
     (migrations, dependencies, configuration, routes). Read the description of the pull request
     (`gh pr view <n>` when available, else the merge commit message, else what the user gives you).
     Then read the diff one area at a time (`git diff <base> <head> -- <paths>`), and read the
     central changed files whole at `head`: a hunk read without what surrounds it misleads.
   - *A spec.* Copy it to `OUT/changes/<short-name>/spec.md` and read it whole. List what it
     requires. For each requirement, find where it lands: the map's areas, their topics and entry
     files tell you where to look; read that code. Nothing is built yet, so you are predicting:
     what must be added, which existing behaviour must change, and what the spec does not say.
     Pin `commit` to the current `HEAD`.

3. **Look beyond the diff.** For every public thing the change alters or removes (a method, a
   column, a route, an event, a job, a setting), search for who else uses it. A user that the change
   does not touch is the part of the blast radius the diff cannot show: it goes on the page, either
   as an unmarked element with a note or as a row of the last chapter. For a spec, the same search
   tells you what will have to change that the spec does not list.

4. **Sort the areas.** An area where behaviour changes gets its own chapter: five at most, the most
   consequential first. Areas touched mechanically (a renamed call, a translation, a view adjusted)
   appear on the map in chapter 1 and share one short chapter, or none.

5. **Read `SKILL/reference/authoring.md` in full** (its section on change marks is written for this
   procedure), then write `storyboard.md`:
   - **Chapter 1, blast radius**: the map from `H.radius`, in four or five steps, not one per
     area. First step: the whole map, `known`; its caption says in one sentence what the change
     is for, in the words of someone who will use it. Then the areas where behaviour changes, most
     important first, two or three areas per step, each marked and given one line of at most five
     words. Then the areas touched mechanically, all in one step. Last step, `all: true`: how many
     areas of how many, **who will notice the change and when** (the user-visible consequence in
     one sentence), and what is not touched that one would expect to be.
   - **Chapter 2, in short**: one or two steps, for the reader who will stop here. The same `row`
     elements and `legend` as the last chapter, four rows at most: what the people who use the
     product will see change (state `ok`), then the conflicts and the open points that could change
     the decision, most serious first, in the same words as in the last chapter. Each row must be
     understood alone, in plain words ("A nightly staff import erases the new answers"); its
     sublabel says where it is shown ("chapter 6"). This is the one place where the page points
     forward. The caption says what the rows say ("Two conflicts with code the change does not
     touch, and one open point"), never what the chapter is for.
   - **One chapter per major area**, representation "change on a known picture".
   - **Last chapter, the decision**: "Before merging" for a pull request, "Before building" for a
     spec. A checklist of `row` elements, one per thing to check or decide, each with a state:
     `err` when it conflicts with something that exists, `wait` when it is open (not tested, not
     specified, depends on data you cannot see), `ok` when the change itself covers it (cite the
     test or the spec line). Give the chapter a `legend` naming the three states. **Most serious
     first**: the conflicts, then the open points by how much they can hurt, then what is covered,
     which may arrive several rows per step. Ten rows at most: merge the ones a single decision
     settles. A row's label is the point in six words at most, its sublabel the reason in ten. The
     last step, `all: true`, counts them ("2 conflicts, 4 open, 4 covered": the numbers must match
     the rows) and names the one thing to look at first. Do not give a verdict: give what is
     needed to reach one. Typical rows for a pull request: data migration and whether it can be
     rolled back; behaviour users will see change; users of the changed code outside the diff;
     deployment order, flags and settings; which new paths have a test and which do not; new
     queries on hot paths. For a spec: contradictions with current behaviour; points left
     undecided; parts larger than they read; data to migrate.
   - A consequence outside the diff (code the change does not touch but now collides with) is the
     most valuable thing on the page. Show it in the chapter where it bites, as an element of its
     own with a state (`wait` or `err`) and an arrow to what it damages, never a grey note and
     never for the first time in the last chapter: the checklist only repeats it.
   - An element that carries a fact is attached to what the fact is about: an arrow to it, or a
     place inside it. A box joined to nothing and a grey note under a distant box were what cold
     readers of the first versions could not place.
   - A colour of your own needs its legend. When a chapter sorts elements with states ("named by
     the spec" in blue, "not named" in dashed amber), give it a `legend` saying so.
   - 20 to 40 steps in all. The reader knows the system: do not re-explain it.

6. **Author the content.** `content/00.js`:
   `H.meta({ title, subtitle, commit: '<head>', base: '<base>', kind: 'pr', words })` for a pull
   request, `H.meta({ title, subtitle, commit: '<HEAD>', kind: 'spec', words })` for a spec. Every step that states a
   change cites the lines that make it: the code at `head`, `base:` lines when the caption says how
   it was before, `spec:` lines for what the spec asks. A step of a spec's walkthrough cites both the
   spec lines and the current code where they land.

7. **Build, look, have it read cold, check, report**, exactly as steps 5 to 8 and 10 of procedure
   2, with `OUT/changes/<short-name>` as the folder. Tell the cold reader one thing more than the
   brief: that the walkthrough explains a change to a system, to an engineer who must decide
   whether to accept it. In the spot-check, a claim about a change holds only if
   the cited lines differ between `base` and `head` in the way the caption says: check with
   `git diff <base> <head> -- <file>`. When the page is final, run `node SKILL/scripts/map.mjs OUT`
   once more: the map page then lists the change in its header. Run `usage.mjs end`, then report,
   starting with its line: where the page is; the areas reached; the
   three to five consequences that matter most; every row of the last chapter that is `wait` or
   `err`; what you could not determine.

## Reading with a chat

Not a procedure for you: a way for the reader to open what you built. The pages work from disk as
they are. Served by `node SKILL/scripts/serve.mjs OUT --src PROJECT` (then `http://127.0.0.1:4173/`),
the same pages gain a chat: clicking a box, an arrow or the caption opens a panel on the right that
already knows the walkthrough, the step on screen and the element clicked. The question is answered
by Claude Code started in `PROJECT` with three read-only tools (Read, Grep, Glob), given the caption
and the lines that step cites, so most answers need no search. An answer is a few sentences with its
sources; when the answer is a structure, the model adds a small figure (boxes and arrows, or who
calls whom) that opens over the stage, drawn with the same kinds, states and change marks as the
walkthrough. This is why references must be exact and complete: they are the chat's starting point.

The server listens on 127.0.0.1 only and has no accounts: whoever reaches it can ask about the
repository. `--model` (default `sonnet`) and `--effort` (default `low`) choose the answering model;
`--mount /name=OUT,src=REPO` (repeatable) serves several projects, and `remote=host:REPO` answers
from a repository on another machine over ssh.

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
