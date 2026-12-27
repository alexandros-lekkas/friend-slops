/**
 * node tools/cutover-run.mjs [origin/main | SHA] [--run existing-actions-run-id]
 * Build on GitHub without credentials for either game. All traffic changes happen on loopback.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { carryBoth } from '../deploy/keep.mjs';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { run: { type: 'string' } } });
assert(positionals.length <= 1);
const ref = positionals[0] ?? 'origin/main';
const original = 'ed05805c39bf1536b11501989df3b4f8b9def987';
const legacy = join(homedir(), '.cache/friend-slops-swarm/totem-src');
const cmd = (bin, ...args) => execFileSync(bin, args, { encoding: 'utf8' }).trim();
const git = (...args) => cmd('git', ...args);
const gh = (...args) => cmd('gh', ...args);
if (ref === 'origin/main') git('fetch', 'origin', 'main');
const sha = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}');
assert.equal(git('-C', legacy, 'rev-parse', original + '^{commit}'), original);
const scratch = process.env.TMPDIR || (existsSync(join(homedir(), '.local/bin/box-scratch')) ? cmd('box-scratch') : tmpdir());
const dir = mkdtempSync(join(scratch, 'rehearsal-'));
const old = join(dir, 'original'), next = join(dir, 'candidate');
console.log('Two local sites', dir, original, '→', sha);

const run = values.run ?? gh('workflow', 'run', 'check.yml', '--ref', git('branch', '--show-current'), '-f', 'rehearsal=' + sha).match(/runs\/(\d+)/)?.[1];
assert(/^\d+$/.test(run), 'Expected a GitHub Actions run ID');
console.log('Build', 'https://github.com/alexandros-lekkas/friend-slops/actions/runs/' + run);
const artifact = 'rehearsal-' + sha;
const limit = Date.now() + 30 * 60_000;
for (;;) {
  const build = JSON.parse(gh('run', 'view', run, '--json', 'status,jobs,workflowName'));
  assert.equal(build.workflowName, 'Check');
  const pack = build.jobs.find((j) => j.name === 'Pack candidate for local Chrome');
  if (pack?.conclusion === 'success') break;
  assert(!pack?.conclusion && build.status !== 'completed' && Date.now() < limit, 'Check the GitHub build above');
  await wait(15_000);
}
gh('run', 'download', run, '-n', artifact, '-D', dir);

const wrangler = resolve('node_modules/wrangler/wrangler-dist/cli.js');
if (!existsSync(wrangler)) cmd('npm', 'ci', '--prefer-offline', '--no-audit');
if (!process.env.PLAYWRIGHT_AT) {
  cmd('npm', 'install', '--prefix', dir, '--no-save', '--no-audit', '--ignore-scripts', 'playwright@1.66.1');
  process.env.PLAYWRIGHT_AT = join(dir, 'node_modules') + '/';
}
for (const [cwd, repo, commit, files] of [[old, legacy, original, 'old'], [next, '.', sha, 'next']]) {
  mkdirSync(cwd);
  const archive = execFileSync('git', ['-C', repo, 'archive', commit, 'deploy', 'src', 'wrangler.jsonc'], { maxBuffer: 200 * 1024 ** 2 });
  execFileSync('tar', ['-x', '-C', cwd], { input: archive });
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir');
  renameSync(join(dir, files), join(cwd, 'dist'));
}
const built = join(next, 'dist');
const baseline = !/"cutover"\s*:/.test(readFileSync(join(next, 'wrangler.jsonc'), 'utf8'));
assert.equal(existsSync(join(built, 'carry/index.html')), !baseline, 'Missing or unexpected transfer page');
if (baseline) console.log('Pre-cutover main. Testing its own Worker and metadata without the optional transfer page.');
carryBoth(built, join(old, 'dist'));
const check = async (tool, ...args) => {
  const child = spawn(process.execPath, [tool, ...args], { stdio: 'inherit', env: { ...process.env, TMPDIR: dir } });
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, tool + ' failed');
};
await check('deploy/verify-pair.mjs', old, built, baseline ? '.' : next);
const free = async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  return String(port);
};
const cleanup = [];
async function serve(cwd) {
  const port = await free(), data = join(cwd, '.local-test-data');
  let inspector = await free();
  while (inspector === port) inspector = await free();
  const child = spawn(process.execPath, [wrangler, 'dev', '--local', '--infer-origin-from-routes=false', '--ip', '127.0.0.1',
    '--port', port, '--inspector-port', inspector, '--persist-to', data, '--show-interactive-dev-session=false', '--log-level', 'warn',
    ...(cwd === next && !baseline ? ['--env', 'cutover'] : [])], {
    cwd, stdio: 'inherit', env: { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, CI: '1', WRANGLER_SEND_METRICS: 'false',
      WRANGLER_LOAD_DEV_VARS_FROM_DOT_ENV: 'false', GOMAXPROCS: '2', RAYON_NUM_THREADS: '2' },
  });
  const done = once(child, 'exit');
  const ended = () => child.exitCode !== null || child.signalCode !== null;
  cleanup.push(async () => {
    if (ended()) return;
    const ps = cmd('ps', '-o', 'pid,ppid,user,args', '-p', String(child.pid));
    console.log(ps);
    const [pid, parent] = ps.split('\n')[1].trim().split(/\s+/);
    assert.equal(Number(pid), child.pid);
    assert.equal(Number(parent), process.pid);
    assert(ps.includes(wrangler + ' dev --local') && ps.includes(data));
    child.kill('SIGINT');
    await done;
  });
  const address = 'http://127.0.0.1:' + port;
  const until = Date.now() + 180_000;
  while (!ended() && Date.now() < until) {
    const r = await fetch(address, { redirect: 'error', signal: AbortSignal.timeout(3000) }).catch(() => undefined);
    if (r?.ok) {
      assert.equal(await r.text(), readFileSync(join(cwd, 'dist/index.html'), 'utf8'));
      return { address, port };
    }
    await wait(300);
  }
  throw Error('Local Wrangler did not start for ' + cwd);
}
try {
  const first = await serve(old), second = await serve(next);
  await check('tools/cutover-check.mjs', first.address, '--old', '--dist', join(old, 'dist'));
  await check('tools/cutover-check.mjs', second.address, '--dist', built, ...(baseline ? ['--baseline'] : []));
  await check('tools/cutover-rehearse.mjs', first.port, second.port);
  await check('tools/cutover-players.mjs', first.port, second.port);
  console.log('Rehearsal passed', original, '→', sha, '→', original);
} finally {
  const results = await Promise.allSettled(cleanup.reverse().map((stop) => stop()));
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}
