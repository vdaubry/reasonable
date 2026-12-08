/* Chapter 7 — the glasses fast path: route inside the turn, delegate without a model turn, answer without a second one. */
(() => {
  const { box, ext, mod, tok, E, O, TF, TO, TP } = window.H;
  const FD = 'src/glasses/fast-delegation.ts:', JV = 'src/glasses/jev-router.ts:';
  window.H.add({
    id: 'c7', title: 'Glasses: the fast path', short: 'Glasses fast path',
    nodes: {
      glasses: ext(30, 250, 170, 96, 'Glasses', 'a dictated request'),
      chan: box(260, 250, 160, 96, 'API channel', 'HTTP message route'),
      resolve: mod(490, 250, 200, 96, 'handleLLM()', 'context resolved:\nglasses profile on'),
      jev: box(770, 250, 190, 96, 'Router', 'fast or strong?'),
      fast: ext(1060, 70, 260, 96, 'Fast-model turn', 'the normal path,\nlean prompt'),
      deleg: mod(1060, 430, 260, 96, 'delegateGlassesRequest()', 'create a job: once, now'),
      job: ext(1380, 430, 190, 96, 'Background job', 'bg-… session\nresearch model'),
      final: mod(620, 540, 300, 84, 'TurnFinalizer', 'job done: post the answer as is'),
      req: tok('“is the 7:42 on time?”', 'glasses', { dy: -70 }),
      ack: tok('ack', 'deleg', { dy: -66, st: 'ghost' }),
      ans: tok('answer', 'job', { dy: 70, st: 'ok' }),
    },
    edges: {
      e1: E('glasses.r', 'chan.l', ''), e2: E('chan.r', 'resolve.l', 'handle()'),
      e3: E('resolve.r', 'jev.l', ''),
      e4: E('jev.t', 'fast.l', 'fast · or no verdict', { lp: .7 }),
      e5: E('jev.b', 'deleg.l', 'strong', { lp: .7 }),
      e6: E('deleg.r', 'job.l', ''),
      e7: E('fast.b', 'glasses.t', 'reply', { via: [[1190, 200], [115, 200]], lp: .5 }),
      e8: E('deleg.t', 'glasses.b.70', 'acknowledgement, no model turn', { via: [[1190, 392], [149, 392]], lp: .55 }),
      e9: E('job.b', 'final.r', 'cron trigger, same handle()', { lp: .6 }),
      e10: E('final.l', 'glasses.b.30', 'answer, no second turn', { lp: .35 }),
    },
    steps: [
      { show: 'glasses chan resolve e1 e2 req',
        cap: 'A new constraint: <b>latency</b>. The wearer has asked aloud and is looking at a lens. A glasses conversation is an ordinary session whose settings carry a glasses profile, which the resolver turns into a lean prompt, a restricted model list and extra tools. Automatic recall is skipped for it.',
        r: ['src/glasses/context.ts:54-80', TP + '125-132', 'src/glasses/input-context.ts:12-17'] },
      { show: 'jev e3', set: { req: { at: 'jev', dy: -70 } },
        cap: 'One decision is inserted in the turn, after the context is resolved and before the payload is enriched: can the fast model answer this, or does it need research? An external classifier decides in at most 1.5 s. A verdict cached by the earlier voice-routing probe is reused.',
        r: [O + '747-752', O + '865-874', JV + '95-107'] },
      { show: 'fast e4 e7', set: { req: { at: 'fast', dy: -70 } }, fx: [['pulse', 'e4'], ['pulse', 'e7', { delay: 900, dur: 1400 }]],
        cap: '<b>Fast</b>, or no verdict at all (no key, an error, a timeout): the turn simply continues as in chapter 4, on the conversation’s fast model. The router can only ever add a shortcut; when it fails, nothing changes.',
        r: [O + '874', JV + '66-92', O + '863'] },
      { show: 'deleg e5 job e6 ack e8', set: { req: { at: 'job', dy: -70 }, ack: { at: 'glasses', dy: 72 } }, focus: 'jev', fx: [['pulse', 'e5'], ['pulse', 'e6', { delay: 500 }], ['pulse', 'e8', { delay: 700, dur: 1500 }]],
        cap: '<b>Strong</b>: no model turn happens in this conversation. Code creates a background job directly, in its own session, on the profile’s research model, with the glasses conversation as the place to report to. A one-line acknowledgement is written and broadcast, and <code>handleLLM()</code> returns.',
        r: [O + '875-892', FD + '131-148', FD + '115-118'] },
      { show: 'final e9 e10 ans', hide: 'ack req', set: { ans: { at: 'glasses', dy: 72 } }, fx: [['pulse', 'e9'], ['pulse', 'e10', { delay: 700, dur: 1300 }]],
        cap: 'The job is an ordinary <code>cron</code> turn through the same <code>handle()</code>. When it completes, chapter 5 would wake the conversation with a job-result trigger for a second model turn. For a waiting wearer the finalizer skips that: it <b>posts the job’s answer as is</b>, and reloads the idle subprocess so its next turn has read it.',
        r: [TF + '340-365', TF + '507-555', FD + '38-41'] },
      { all: true,
        cap: 'Every shortcut here has a slower fallback behind it. Delegation fails: the fast model takes the request. The answer must open an app: the ordinary job-result turn runs, with the conversation’s tools. The job fails: an error trigger reaches the glasses. Speed is added on top; the general mechanism stays underneath.',
        r: [O + '875-881', TF + '344-372', TO + '155-175'] },
    ],
  });
})();
