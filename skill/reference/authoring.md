# Authoring a walkthrough

A walkthrough is a folder with `content/*.js`. The files are plain browser scripts, loaded in
alphabetical order after `helpers.js`. They declare data; they contain no behaviour. The build turns
the folder into a page.

## The files

`content/00.js` gives the title, the pinned commit, the word list, and any path prefixes the
chapters share:

```js
(() => {
  window.H.meta({ title: 'Acme scheduler', subtitle: 'how a job becomes a run', commit: 'abc1234',
    words: { run: 'execution, job instance, attempt', 'due job': 'pending job, ready job' } });
  Object.assign(window.H, { S: 'src/scheduler/scheduler.ts:', Q: 'src/queue/worker.ts:' });
})();
```

`words` is rule 13 made checkable: each key is the one name you use for a thing, its value the other
names the same thing goes by (in the code, the spec, the team's speech), separated by commas. The
build fails when one of those other names appears in a caption or on a label. A sublabel and text
in `<code>` are not checked: that is where the code's own name appears, once.

Each chapter is one file (`01.js`, `02.js`, …) that calls `H.add` once:

```js
/* Chapter 1 — one job, from the table to a run. Component view that grows. */
(() => {
  const { box, ext, store, tok, E, S, Q } = window.H;
  window.H.add({
    id: 'c1', title: 'One job, from the table to a run', short: 'One job',
    nodes: {
      clock: ext(60, 280, 150, 90, 'Clock', 'every 30 s'),
      sched: box(330, 270, 220, 110, 'Scheduler', 'finds what is due'),
      jobs: store(340, 470, 200, 76, 'jobs', 'next_run_at'),
      worker: box(760, 270, 220, 110, 'Worker', 'runs one job'),
      job: tok('job 42', 'jobs', { dy: -58 }),
    },
    edges: {
      tick: E('clock.r', 'sched.l', 'tick()'),
      due: E('sched.b', 'jobs.t', 'due rows', { la: 'start', lx: 10 }),
      give: E('sched.r', 'worker.l', 'dispatch(job)'),
    },
    steps: [
      { show: 'clock sched tick',
        cap: 'Nothing here is event-driven. A <b>clock</b> wakes the scheduler every 30 seconds, and everything that follows starts from that tick.',
        fx: [['pulse', 'tick']],
        r: [S + '41-58'] },
      { show: 'jobs due job',
        cap: 'On each tick it asks one question of the <code>jobs</code> table: which rows have a <code>next_run_at</code> in the past?',
        r: [S + '60-74', 'db/schema.sql:112-120'] },
      { show: 'worker give', set: { job: { at: 'worker', dy: -72 }, worker: { st: 'run' } },
        cap: 'Each due row is handed to a worker. The scheduler does not wait for it: by the time the job runs, the tick is over.',
        fx: [['pulse', 'give']],
        r: [S + '76-90', Q + '12-30'] },
    ],
  });
})();
```

## The figure

Coordinates are in a fixed space **1600 wide × 664 high**, origin top-left; the page scales it to the
window. Keep 20 px clear on every side. The caption sits below the figure: within the 45-word limit
it takes two lines, sometimes three, and three lines fit. Do not rewrite a caption to save a line.

## Nodes

`kind(x, y, w, h, label, sublabel, options)`. Labels are HTML (`&lt;` for `<`); `\n` in a sublabel
breaks the line.

| Kind | Looks like | Use it for |
|---|---|---|
| `box` | white box, dark border | a main component |
| `mod` | lighter box | a module inside a component |
| `ext` | grey fill, no border | something outside the system: a user, another service |
| `store` | box with a thick bottom edge | a table, a file, a queue on disk |
| `solid` | large white container, title top-left | "open the box": a component drawn around its parts |
| `lane` | dashed container, title top-left | a grouping, a scope, a process boundary (never dimmed) |
| `guard` | row with a diamond | a check or a decision |
| `exit` | red pill | a terminal outcome: dropped, failed, refused |
| `state` | pill | a state, or an outcome that is not a failure |
| `slot` | small box | a cell in a queue or a list, a numbered phase |
| `layer` | thin row, label left, sublabel right | one row of a stack |
| `row` | wide row: a round sign, the label, then the sublabel right after it | one line of a checklist. With `st: 'ok'`, `'wait'` or `'err'` the sign is ✓, ? or ! |
| `life` | header with a dashed line below (`len` px) | a participant in a sequence diagram |
| `act` | thin blue rectangle | an activation on a lifeline |
| `bar` | bar with a coloured fill | a gauge, a budget, a duration drawn to scale |
| `note` | plain grey text | an annotation next to something |
| `code` | monospace block | three or four lines of real expression or rule |
| `tok` | coloured pill | the thing that travels: a request, a message, a job |
| `area`, `grp` | a cell and a block of the project's map | only through `H.radius` (impact walkthroughs) |

Options on any node: `st` (state, below), `keep: true` (never dimmed), `href` (below).
`bar` takes `fill` (percent), `bar` (fill colour), `mark` (percent, a dashed red limit line).

A token is `tok(label, at, { dx, dy, st, w })`: it sits at the centre of node `at`, offset by
`dx`/`dy` (use `dy` of about minus half the node's height minus 20 to sit above it). Its width
follows its label. Move it with `set: { job: { at: 'worker' } }` and it glides there; `dx`/`dy` keep
their previous values unless you set them too, and `l` relabels it on the way. A token cannot be shown
and moved in the same step, and one token cannot split into two: show the second token where it is
born, and move it in the next step.

States (`st`) of a node, any kind except `tok`: `run` (blue, with a moving underline: working now),
`hot` (blue: the one to look at), `wait` (amber, dashed: blocked or queued), `ok` (green), `err` (red),
`off` (grey, dashed: disabled or gone), `ink` (dark fill).

States of a token are a different list: no state is the default, a solid blue pill; then `cron`
(dark), `wait` (amber), `ok` (green), `err` (red), `dead` (grey, struck through), `ghost` (outline
only: a copy, a record, a badge). A node state on a token is unreadable; the build rejects it.
`st: ''` in a `set` clears a state on either.

**Ids are global across chapters.** A node with the same id in a later chapter is the same box: if
its coordinates differ there, it moves. Reuse an id when it is the same thing, and give it the same
position unless the move means something. Edge ids are per chapter.

## Edges

`E(from, to, label, options)`. An end is `'id.side.pct'`: side `l`, `r`, `t` or `b`, and an optional
position along that side from 0 to 100 (default 50, decimals allowed). `'sched.r'` is the middle of
the right side; `'sched.l.25'` is a quarter of the way down the left side. Any node can be an end,
containers included. An end can also be a point `[x, y]`.

An arrow is straight only when its two ends line up. Between boxes of different sizes, compute the
percentage that makes them line up (`'a.b.37.5'`), or the arrow gets a small jog. The arrowhead
follows the last segment: when the destination is a point, make sure the arrow arrives along the axis
you mean (give the corner with `via` if not).

Routing is orthogonal and automatic: side-to-side ends get one elbow halfway (`mx` moves a vertical
segment, `my` a horizontal one); `via: [[x, y], …]` gives the corners yourself. For a sequence diagram
give `y` and bare node ids: `E('a', 'b', 'call()', { y: 210 })` draws a horizontal message at that
height between two lifelines.

Label placement: `lp` is the position along the path from 0 to 1 (default 0.5), `lx`/`ly` shift it,
`la` is `'start'`, `'middle'` or `'end'`. Labels sit just above the line; on a vertical segment use
`la: 'start', lx: 10`.

`k` sets the kind: default is a call (solid), `'async'` (dashed: happens later, or out of band),
`'ret'` (thin grey: a return), `'err'` (red), `'wait'` (amber). `noarrow: true` removes the arrowhead.

## Steps

A chapter starts with nothing on screen. Its first step must `show` what it opens with (elements the
reader already met in an earlier chapter do not count against the limits; add `quiet: true` so they
are not highlighted as new).

| Field | Meaning |
|---|---|
| `show` | ids that appear (space-separated). They are highlighted as new. |
| `hide` | ids that leave. |
| `set` | `{ id: { …properties } }`: change anything about a node or an edge. Position and size changes animate; `l`/`s` change the text; `st` the state; `at` moves a token; `fill` grows a bar. |
| `focus` | ids to keep at full strength besides those shown or set. Everything else visible is dimmed. |
| `all: true` | dim nothing (a summary step). |
| `quiet` | `true`: show everything in this step without the "new" highlight. Or a list of ids (`quiet: 'orch db'`): only those, for a known element that returns next to new ones. |
| `cap` | the caption. HTML: `<b>` for the term being introduced, `<code>` for an identifier, `<em>` for a coloured emphasis. |
| `fx` | one-shot motions, below. |
| `r` | the references: `'path/from/repo/root.ts:12-40'` or `':12'`. At least one. They must be the lines that show the caption is true, not the top of the file. |

Motions: `['pulse', edgeId]` sends one dot along an edge (a call, a message);
`['stream', edgeId, { n: 5 }]` sends several (data flowing); `['flash', nodeId]` rings a node (it was
just touched); `['shake', nodeId]` shakes it (refused, failed). Options: `delay` and `dur` in ms,
`rev: true` to travel backwards. `R` replays them in the page. A motion states a fact; if you cannot
say which, remove it.

`href` on a node makes it a link, shown with a small arrow: `'#3.1'` jumps to a step of this
walkthrough, `'other-area/index.html'` opens another one. Nothing else is
clickable, by design.

## Change marks and the known picture (impact walkthroughs)

An impact walkthrough shows what a change does to a system the reader already knows. Three things
exist only for it.

**`known: true` on a step**: the step shows a picture the reader already has, so nothing in it is
highlighted as new and nothing is dimmed. It may show up to 14 elements. Use it once, to open a
chapter. No element shown by a known step may carry a change mark.

**`chg` on a node or an edge**: `'new'` (the change adds it: green, `+`), `'mod'` (it exists and the
change alters it: amber, `~`), `'del'` (the change removes it: red, `−`, struck through). Put it in
the element's options when the element appears already marked (`box(…, { chg: 'new' })`,
`E(a, b, 'label', { chg: 'new' })`), or in a `set` when a known element is altered
(`set: { rank: { chg: 'mod', s: 'now per team' } }`). `chg: ''` clears it. A legend appears by itself
whenever a mark is on screen. A mark is not a state: `st` still says what the element is doing.
Mark only what the change touches. An element that stays as it is and matters to the story (a caller
that will now receive something else) stays unmarked, with a `note` beside it.

**`H.radius({ touched: [ids] })`**: the project's map as nodes, laid out like the map page: one
`grp` per group (`g-<group name in lowercase, hyphens>`) and one `area` per area (`a-<area id>`).
`touched` lists the area ids the change reaches; each is given room for its name and one line. It
returns `{ nodes, all }`. These nodes are not counted by the limits: the reader knows the map.

```js
/* Chapter 1 — blast radius: the map, then each area the change reaches. */
(() => {
  const R = window.H.radius({ touched: ['billing', 'accounts'] });
  window.H.add({
    id: 'c1', title: 'Blast radius', short: 'Radius',
    nodes: R.nodes, edges: {},
    steps: [
      { show: R.all, known: true,
        cap: 'The system as you know it. This change adds <b>multi-currency invoices</b>.', r: ['spec:1-9'] },
      { set: { 'a-billing': { chg: 'mod', s: 'an invoice gets a currency' } },
        cap: 'Most of it lands in <b>Billing</b>: …', r: ['app/models/invoice.rb:12-40'] },
      { set: { 'a-accounts': { chg: 'mod', s: 'default currency per client' } },
        cap: '<b>Accounts</b> gains one setting, read by Billing.', r: ['app/models/client.rb:8-15'] },
      { all: true, set: { 'a-billing': { href: '#2.1' } },
        cap: 'Two areas of twelve. Accountants see a currency on every invoice from the next one issued. Reporting and exports are <b>not</b> touched: they still read amounts as euros.', r: ['base:app/reports/revenue.rb:20-31'] },
    ],
  });
})();
```

The line on an area (`s`) is what the area gains, loses or does differently, in five words at most.
Mark two or three areas per step, not one: the reader knows the map.
On the last step, give each area that has a chapter an `href` to it.

**References** in an impact walkthrough point to three places: `'path/file.rb:12-40'` is the code
at the pinned commit (the head of a pull request; today's code for a spec); `'base:path/file.rb:12-40'`
is the code before the change (`H.meta({ base })`), for "it used to"; `'spec:12-40'` is the spec file
kept in the walkthrough folder as `spec.md`.

**Checklist** — the last chapter of an impact walkthrough. `row` elements stacked from the top,
full width (`row(36, y, 1528, 44, 'The nightly import deletes the answers', 'it keeps only the tags of the file, every night', { st: 'err' })`,
52 px apart). The chapter carries `legend: { err: 'conflict', wait: 'open', ok: 'covered' }` (the
words are yours: "settled", "to decide"), shown beside the step counter. Rows already shown are not
dimmed when the next arrives: add `keep: true` to each. Order and wording: procedure 3 of SKILL.md.
The "in short" chapter of an impact walkthrough is the same thing with four rows at most.

A `legend` names any of the states `ok`, `wait`, `err` and `run` (blue). Use it in any chapter where
a state sorts elements into kinds of your own (`legend: { run: 'named by the spec', wait: 'not
named' }`): a colour the reader has to guess is noise.

**Change on a known picture** — the representation of every chapter after the first. Open with one
`known` step: the part of the area the change touches, drawn as the reader knows it (when the area
has a walkthrough, take the names and the shape from its `walkthrough.json`). Then one change per
step: a new element appears marked `new` with its arrow; a known element is `set` to `mod` with a
sublabel saying what is different; a removed one is `set` to `del`. Where behaviour changes, send a
token down the old route, then down the new one: the reader sees the difference instead of reading it.

## Choosing a representation

Pick per chapter, from what the chapter has to make the reader see.

**Component view that grows** — "what are the parts and who talks to whom". Start with two or three
boxes, add one part per step with its arrow, move a token through them as the caption follows it. To
go inside a part, enlarge it (`set` its `x, y, w, h`, kind `solid`) and show its modules inside. Best
opening chapter.

**Decision flow** — "what can happen to it here". A column of `guard` rows joined top to bottom, each
with its outcome to the right as an `exit` or a `state`. Reveal one guard and its outcome per step, in
the order the code evaluates them. Say which outcomes are silent. Label the sideways arrow with the
answer that leads to the outcome (`'yes'`); the unlabelled downward arrow is then the other answer.
Label both when a guard reads more naturally the other way round. A long column of guards revealed
one by one is a list: move a token down it and stop it where it is refused, so that something
happens.

```js
g1: guard(860, 70, 300, 42, 'already running?'), x1: exit(1210, 70, 150, 42, 'skipped'),
g2: guard(860, 126, 300, 42, 'past its deadline?'),
// edges: n1: E('g1.b', 'g2.t', ''), y1: E('g1.r', 'x1.l', 'yes', { k: 'err' })
```

**Sequence** — "in what order, who waits for whom". `life` nodes across the top (give each `len`,
about 570 for a full-height figure), messages as edges with `y` increasing by 30 to 40 per message,
returns with `k: 'ret'`, `note` nodes for what happens between calls. Reveal one to three messages per
step and `pulse` the new one. Six or seven lifelines at most.

```js
a: life(60, 12, 200, 54, 'Scheduler', '', { len: 570 }), b: life(420, 12, 200, 54, 'Worker', '', { len: 570 }),
// edges: m1: E('a', 'b', 'dispatch(job)', { y: 100 }), m1r: E('b', 'a', 'accepted', { y: 134, k: 'ret' })
```

**Queue or slots over time** — "what waits behind what". A `lane` as the queue, `slot` nodes inside
for the items, `st: 'run'` on the one being served and `st: 'wait'` on the others; advance by changing
states and moving tokens. Good for concurrency rules and ordering guarantees.

**State machine** — "what states can it be in". `state` pills, edges labelled with the event. Reveal
the happy path first, then one abnormal transition per step; mark the current state with `st: 'hot'`.

**Layer stack** — "what is it made of, in what order". `layer` rows inside a `lane`. Weak on its own:
it is a list. Use it when order or precedence is the point (first match wins, later overrides
earlier), reveal a few rows per step, and pair it with something that changes.

**Timeline to scale** — "how long, and what happens at each deadline". One `bar` per phase placed on
an axis where x is time (pick a scale, for example 15 px per second), `note` nodes as tick labels,
`mark` or a vertical edge for a hard limit. Use it when real durations and timeouts are the story.

**The whole picture** — the last chapter of a long walkthrough: the chapter-1 drawing again, with
`quiet: true`, then one step per earlier chapter that puts its complication back on the drawing as a
`ghost` token with `href: '#N.1'`.

## Layout guidance

- Decide the final picture of the chapter first, on paper: every node with its position. Then order
  the steps. Elements do not rearrange themselves; what you place in step 1 is where it is in step 9.
- Read left to right for flow, top to bottom for order in time or precedence.
- Sizes that work: main boxes 200–330 × 90–110, modules 150–200 × 76–84, guards and slots 42–60
  high, layers 34 high. A label needs about 10 px per character in a `box`, about 8 in the smaller
  kinds (`mod`, `guard`, `exit`, `state`, `slot`, `layer`); a sublabel about 8; plus 24 of padding
  (40 on the left of a `guard`). If the text does not fit, widen the box or shorten the text.
- The title of a `lane` or a `solid` takes its top 36 px: start what it contains 40 px below its top.
- Leave at least 60 px between two boxes joined by a labelled arrow, more if the label is long: a
  label needs about 8 px per character along the arrow.
- Do not let an arrow pass through a box. Route around with `mx`, `my` or `via`, or move the box.
- Two arrows into the same side of a box: give them different positions (`.l.30` and `.l.70`).
- Keep what the step is about near the centre, and what is new near what it relates to.
- One accent at a time. If a step shows five new things, the reader does not know which one the
  caption is about; that step is two steps.
- Check at 1440×900 (the default of the scripts). Text is sized for that.
