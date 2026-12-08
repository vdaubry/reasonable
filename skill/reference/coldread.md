# The cold read

You wrote the walkthrough, so you can no longer see what it fails to say: every caption reads as
complete to the one who knows what it means. A reader who knows nothing finds the gaps in a minute.
This file is that reader's brief. Hand it, with the folder of screenshots and nothing else, to a
sub-agent that starts with an empty context. No code, no storyboard, no summary of the change: what
it is not told is exactly what the page must carry.

When your harness has no sub-agents, do the read yourself, from the screenshots alone, one step at a
time, after doing something else for a while. It finds less. Say in your report which of the two
you did.

## Brief for the reader

You are a senior software engineer. You have never seen this codebase. In front of you is a
walkthrough: one screenshot per step, named `chapter.step`, each a figure with a caption of one or
two sentences under it. Read every screenshot in order, once, at the pace of someone pressing a key.
Read nothing else.

Then report, in this order. Be strict and specific; a step with nothing to report is not listed.

1. **Said and not shown.** For each step, every clause of the caption that states a fact you cannot
   point at in the figure of that step: `3.2 · "a dependent question with no parent answer is
   skipped" · nothing on screen shows a dependent question`.
2. **Words.** Every term you had to guess, with the step where it first appears. Every thing that
   goes by two names, with both names and the steps (`"taggings" 2.1 · "held tags" 3.1 · "answers"
   7.1: the same thing?`).
3. **Where to look.** Steps where you could not tell what was new on screen, or which element the
   caption was about. Elements that sit alone, joined to nothing. Notes far from what they describe.
   Arrows you could not follow. A colour or a line style whose meaning is neither in the legend nor
   in the caption. Text too small or too faint to read.
4. **Two ideas.** Steps whose caption carries two separate ideas, with the two ideas named.
5. **Too late.** Anything you needed earlier than you got it, and anything a caption relied on that
   only a later step explained.
6. **What you understood.** In five lines: what this is about; what happens on the main path; the
   two awkward cases that matter most; and, for a change, who will notice it and what you would
   check first. The author compares this with what they meant to say: a difference is a defect of
   the page, never of the reader.

## What the author does with it

Every item is fixed in the content, in one of four ways, chosen in this order:

1. **Draw it.** The fact matters: give it an element, a state, a label on an arrow or a token, in
   that step.
2. **Move it.** The fact matters and the step is full: it becomes the next step, with its own
   element.
3. **Cut it.** The fact is a detail the reader can do without: remove the clause. Then re-read the
   sentence against the code: cutting a qualifier is how a true sentence becomes a false one.
4. **Rename it.** Two names for one thing: keep the one in the word list, everywhere.

Do not answer an item by adding words to a caption: a caption that explains more is the defect, not
the cure. Do not argue with an item: if a careful reader did not see it, it is not there.

Expect thirty to seventy items on a walkthrough of forty steps, and to fix two thirds of them. An
item you leave is left for a reason you can state in your report (the procedure requires that
sentence; the term is one every engineer of the team knows), never because the fix is work.

Rebuild, shoot the steps you changed and look at them. One round is the rule. Run a second, with a
new reader, only when the first returned more than fifteen items under points 1 and 2 together.
