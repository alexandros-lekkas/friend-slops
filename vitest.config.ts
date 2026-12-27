/**
 * Tests play the game, so how long one takes says more about the machine than about the game. No test has a clock to
 * beat: every loop in them ends after so many seconds of play. The limit here only stops one that hangs.
 */
import { availableParallelism } from 'node:os';
import { relative } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import seconds from './tools/test-times.json' with { type: 'json' };
import { defineConfig } from 'vitest/config';
import { keepIslands } from './tools/keep-islands.mjs';

const HANG = 15 * 60_000;
// All runners must agree on the split, even with different local Vitest caches.
// Give the longest remaining file to the lightest shard and run it first there.
class Balanced extends BaseSequencer {
  override async shard(files: TestSpecification[]) {
    const { index, count } = this.ctx.config.shard!;
    const shards = Array.from({ length: count }, () => ({ load: 0, files: [] as TestSpecification[] }));
    const weights: Record<string, number> = seconds;
    const ranked = files.map((file) => {
      const path = relative(this.ctx.config.root, file.moduleId).replaceAll('\\', '/');
      return { file, path, cost: weights[path] ?? 2 };
    });
    ranked.sort((a, b) => b.cost - a.cost || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    for (const { file, cost } of ranked) {
      const next = shards.reduce((a, b) => a.load <= b.load ? a : b);
      next.files.push(file);
      next.load += cost;
    }
    return shards[index - 1].files;
  }

  override async sort(files: TestSpecification[]) {
    return this.ctx.config.shard ? files : super.sort(files);
  }
}

export default defineConfig({
  plugins: keepIslands(),
  test: {
    testTimeout: HANG, hookTimeout: HANG, setupFiles: ['test/ready.ts'],
    maxWorkers: Math.min(4, availableParallelism()),
    sequence: { sequencer: Balanced },
  },
});
