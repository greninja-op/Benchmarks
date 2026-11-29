import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import sharp from 'sharp';
import { aggregate, summarizeExport } from '../telemetry.mjs';
import { verifyImage } from '../capture.mjs';

const fixture = name => fileURLToPath(new URL('fixtures/' + name, import.meta.url));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

test('documented telemetry fields, measured zero, cumulative baseline, and session isolation', async () => {
  const codex = await readFile(fixture('codex.jsonl'), 'utf8');
  const gemini = await readFile(fixture('gemini.jsonl'), 'utf8');
  const c = summarizeExport(codex, 'codex');
  assert.deepEqual(c.usage, { inputTokens: 120, outputTokens: 70, cacheReadTokens: 0, cacheWriteTokens: 10, reasoningTokens: 21 });
  assert.equal(c.toolCalls, 1);
  assert.equal(summarizeExport(gemini, 'gemini').resolvedModel, 'gemini-fixture');
  assert.equal(summarizeExport(gemini, 'gemini').elapsedMs, 2010);
  assert.deepEqual(summarizeExport(gemini, 'gemini', {
    cumulative: true, baseline: { inputTokens: 50, outputTokens: 30, cacheReadTokens: 9 }
  }).usage, { inputTokens: 30, outputTokens: 13, cacheReadTokens: 0 });
  assert.throws(() => summarizeExport(codex + codex.replace('fixture-codex', 'different-thread'), 'codex'), /multiple sessions/);
  assert.throws(() => summarizeExport(codex, 'codex', { cumulative: true, baseline: { inputTokens: 200 } }), /decreased/);
  assert.equal(aggregate([c, { usage: {} }]).usage.inputTokens, undefined);
});

test('publish a legacy Rolex, retry, second same-model run, new category, unknown usage, and failed capture', { timeout: 240_000 }, async t => {
  const temp = await mkdtemp(join(tmpdir(), 'benchmark-flow-test-'));
  t.after(() => rm(temp, { force: true, recursive: true }));
  const repo = join(temp, 'repo');
  const remote = join(temp, 'remote.git');
  const source = join(temp, 'watch build');
  const legacy = 'rolex submariner/Existing Rolex';
  await mkdir(join(repo, '.benchmark', 'publisher'), { recursive: true });
  await mkdir(join(repo, legacy), { recursive: true });
  await mkdir(source);
  for (const name of ['publish', 'files', 'catalog', 'capture', 'telemetry']) {
    await copyFile(fileURLToPath(new URL('../' + name + '.mjs', import.meta.url)),
      join(repo, '.benchmark', 'publisher', name + '.mjs'));
  }
  const { symlink } = await import('node:fs/promises');
  await symlink(fileURLToPath(new URL('../node_modules', import.meta.url)), join(repo, '.benchmark', 'publisher', 'node_modules'),
    process.platform === 'win32' ? 'junction' : 'dir');
  const cli = join(repo, '.benchmark', 'publisher', 'publish.mjs');
  git(temp, 'init', '--bare', '--initial-branch=main', remote);
  git(repo, 'init', '--initial-branch=main');
  git(repo, 'config', 'user.name', 'Fixture');
  git(repo, 'config', 'user.email', 'fixture@example.invalid');
  git(repo, 'remote', 'add', 'origin', remote);
  await writeFile(join(repo, legacy, 'index.html'), '<h1>Existing watch</h1>');
  const catalog = {
    briefs: { 'rolex-submariner': { name: 'Existing brief' } },
    entries: [{ path: legacy, key: 'rolex-submariner', modelKey: 'existing', evidence: { notes: 'existing proof' } }]
  };
  await writeFile(join(repo, 'benchmark.json'), JSON.stringify(catalog));
  git(repo, 'add', 'benchmark.json', legacy);
  git(repo, 'commit', '-m', 'Seed existing benchmark');
  git(repo, 'push', 'origin', 'main');
  const prompt = join(source, 'prompt.md');
  await writeFile(prompt, 'Build a page.\nBenchmark: rolex-submariner\n');
  await writeFile(join(source, '.env.local'), 'SECRET_VALUE=never-publish');
  const page = content => '<!doctype html><style>body{margin:0;background:#102142;color:white;font:48px system-ui}main{padding:100px;background:linear-gradient(115deg,#122646,#5a4176)}[hidden]{display:none!important}div{position:fixed;inset:0;background:red}</style><div data-loading-overlay>Loading</div><main><h1>' +
    content + '</h1></main><script>setTimeout(()=>document.querySelector("div").hidden=true,100)</script>';
  await writeFile(join(source, 'index.html'), page('Submitted Rolex'));
  const run = (options, expected = 0) => {
    const r = spawnSync(process.execPath, [cli, ...options], { cwd: repo, encoding: 'utf8', timeout: 90_000 });
    assert.equal(r.status, expected, r.error?.message ?? r.stderr + r.stdout);
    return r;
  };
  const fromMain = path => git(remote, 'show', 'main:' + path);
  const lookup = id => JSON.parse(fromMain('benchmark.json')).entries.find(entry => entry.runId === id);
  const common = ['--source', source, '--model', 'test-model', '--effort', 'high'];
  const browser = process.env.BENCHMARK_BROWSER ? ['--browser', process.env.BENCHMARK_BROWSER] : [];
  const summary = id => ['publish', '--run-id', id];

  const missing = run(['start', ...common, '--run-id', 'missing-001'], 1);
  assert.match(missing.stderr, /Proposed destination/);
  const ambiguous = run(['start', ...common, '--key', 'airpods-max', '--prompt', prompt, '--run-id', 'missing-002'], 1);
  assert.match(ambiguous.stderr, /rolex submariner.*airpods max/);
  const first = 'existing-001';
  run(['import', ...common, '--provider', 'codex', '--existing', legacy, '--prompt', prompt,
    '--export', fixture('codex.jsonl'), '--run-id', first, ...browser]);
  const plan = JSON.parse(run([...summary(first), '--dry-run']).stdout);
  assert.equal(plan.path, legacy);
  assert.equal(plan.usage.cacheReadTokens, 0);
  assert.ok(plan.files.includes(legacy + '/screenshots/hero.webp'));
  assert.ok(!plan.files.some(path => /prompt\.md|env\.local/.test(path)));
  assert.equal(lookup(first), undefined);
  run(summary(first));
  const firstEntry = lookup(first);
  assert.equal(firstEntry.path, legacy);
  assert.equal(firstEntry.evidence.notes, 'existing proof');
  const image = execFileSync('git', ['show', 'main:' + firstEntry.screenshot], { cwd: remote, maxBuffer: 10 * 1024 * 1024 });
  assert.deepEqual(await verifyImage(image, { hero: true }), { width: 1440, height: 900 });
  const { data } = await sharp(image).raw().toBuffer({ resolveWithObject: true });
  assert.ok(data[0] < 120, 'Loading overlay must be gone before capture');
  const failedBrowser = join(temp, 'missing-chromium');
  await writeFile(join(source, 'index.html'), page('Updated Rolex'));
  const retry = run([...summary(first), '--browser', failedBrowser]);
  assert.match(retry.stderr, /Preserving the previous hero from revision/);
  assert.equal(lookup(first).evidence.hero.revision, firstEntry.evidence.hero.revision);
  assert.notEqual(lookup(first).sourceRevision, firstEntry.sourceRevision);
  assert.equal(lookup(first).evidence.hero.preserved, true);
  const retryImage = execFileSync('git', ['show', 'main:' + firstEntry.screenshot], { cwd: remote });
  assert.ok(image.equals(retryImage));
  assert.match(fromMain(legacy + '/index.html'), /Updated Rolex/);
  run([...summary(first), '--browser', failedBrowser]);
  assert.equal(JSON.parse(fromMain('benchmark.json')).entries.filter(entry => entry.runId === first).length, 1);
  const second = 'second-run-002';
  run(['start', ...common, '--prompt', prompt, '--run-id', second, ...browser]);
  run(summary(second));
  assert.match(lookup(second).path, /^rolex submariner\/test-model-high-second-run-002$/);
  assert.equal(lookup(second).usage, undefined);
  const third = 'new-category-003';
  // Exercise an actual npm build and capture the output it produces.
  await writeFile(join(source, 'package.json'), JSON.stringify({ scripts: { build: 'node build.mjs' } }));
  await writeFile(join(source, 'build.mjs'), "import { mkdir, copyFile } from 'node:fs/promises'; await mkdir('dist'); await copyFile('index.html', 'dist/index.html');");
  await writeFile(prompt, 'Benchmark: product-demo\n');
  run(['import', ...common, '--prompt', prompt, '--provider', 'gemini', '--export', fixture('gemini.jsonl'),
    '--run-id', third, '--remote', remote, '--mobile', ...browser]);
  run(summary(third));
  assert.match(lookup(third).path, /^product-demo\/test-model-high-new-category-003$/);
  assert.equal(lookup(third).usage.inputTokens, 80);
  assert.ok(lookup(third).evidence.mobile);
  assert.deepEqual(JSON.parse(fromMain('benchmark.json')).briefs, catalog.briefs);
  assert.ok(!git(remote, 'ls-tree', '-r', '--name-only', 'main').match(/\.env|prompt\.md|\.jsonl/));
  const fourth = 'failed-new-004';
  run(['start', ...common, '--prompt', prompt, '--run-id', fourth, ...browser]);
  const previousHead = git(remote, 'rev-parse', 'main');
  const failed = run([...summary(fourth), '--browser', failedBrowser], 1);
  assert.match(failed.stderr, /no previous hero/);
  assert.equal(git(remote, 'rev-parse', 'main'), previousHead);
});
