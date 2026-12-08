/* Title, pinned commit, and the path prefixes the chapters share. */
(() => {
  window.H.meta({ title: 'Yapa-AI orchestrator', subtitle: 'the walkthrough', commit: 'bfe3227' });
  Object.assign(window.H, {
    O: 'src/core/orchestrator.ts:', Q: 'src/core/session-work-queue.ts:', SP: 'src/core/stream-processor.ts:', TF: 'src/core/turn-finalizer.ts:',
    TO: 'src/core/turn-outcomes.ts:', CR: 'src/core/context-resolver.ts:', TP: 'src/core/trigger-preprocessor.ts:', TA: 'src/core/turn-assembly.ts:',
    NG: 'src/core/output-necessity-gate.ts:', TR: 'src/db/turn-recovery.ts:', SD: 'src/core/shutdown.ts:', IX: 'src/index.ts:',
    AA: 'src/adapters/anthropic-adapter.ts:', CO: 'src/memory/consolidator.ts:', CF: 'src/config.ts:',
  });
})();
