import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile, rename, copyFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import spawn from 'cross-spawn';
import { aggregate, collector, isCount, summarizeExport, tokenFields } from './telemetry.mjs';
import { categories, categoryFor, chooseKey, loadCatalog } from './catalog.mjs';
import { git, hash, safePath, slug, sourceFiles, within, writeSource } from './files.mjs';
import { isFile, prepareSite, takeCaptures, verifyImage } from './capture.mjs';

const [command, ...args] = process.argv.slice(2);
const definitions = {
  source: 'string', prompt: 'string', key: 'string', provider: 'string', model: 'string', effort: 'string',
  remote: 'string', branch: 'string', 'run-id': 'string', existing: 'string', preview: 'string',
  'static-dir': 'string', page: 'string', 'ready-selector': 'string', 'loading-selector': 'string',
  browser: 'string', export: 'string', baseline: 'string', cumulative: 'boolean', retry: 'boolean',
  'dry-run': 'boolean', 'no-push': 'boolean', mobile: 'boolean'
};
const base = process.cwd();
const absolute = value => value ? resolve(base, value) : undefined;
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const format = value => JSON.stringify(value, null, 2) + '\n';
const safeLabel = (value, label) => {
  if (!value || !/^[a-zA-Z0-9][a-zA-Z0-9 .:/+@_()-]{0,95}$/.test(value) || /^(?:sk-|AIza|ghp_)/.test(value)) {
    throw Error('Provide a valid ' + label + ' identifier.');
  }
  return value;
};
const runKey = id => {
  if (!/^[a-z0-9][a-z0-9-]{7,79}$/.test(id)) throw Error('Invalid run ID.');
  return id;
};
const emit = value => console.log(format(value).trimEnd());

async function sourcePath(value, root) {
  const source = await realpath(absolute(value) ?? base);
  if (!(await lstat(source)).isDirectory() || within(source, root)) {
    throw Error('Supply the website directory with --source. It must not contain the publisher repository.');
  }
  return source;
}

function destinationRemote(root, remote) {
  const remotes = git(root, 'remote').trim().split(/\r?\n/);
  const named = remotes.includes(remote);
  if (named) remote = git(root, 'remote', 'get-url', '--push', remote).trim();
  if (remote.startsWith('-') || /[\r\n]/.test(remote)) throw Error('Invalid destination remote.');
  if (/^(?:https:\/\/|ssh:\/\/|[^/\s]+@[^:/\s]+:)/.test(remote)) {
    if (/^https:\/\/[^/]*@/.test(remote)) throw Error('Use a Git credential helper for HTTPS authentication.');
    return remote;
  }
  return resolve(named ? root : base, remote);
}

async function save(file, value, exclusive = false) {
  if (exclusive) return writeFile(file, format(value), { mode: 0o600, flag: 'wx' });
  const tmp = file + '.' + randomUUID() + '.tmp';
  await writeFile(tmp, format(value), { mode: 0o600, flag: 'wx' });
  await rename(tmp, file);
}

function branchHead(root, dest, branch) {
  const line = git(root, 'ls-remote', '--exit-code', '--heads', dest, 'refs/heads/' + branch).trim();
  return line.split(/\s+/)[0];
}

function resolveConfiguration(options, source, key, root, env) {
  const provider = options.provider ?? env.BENCHMARK_PROVIDER ?? 'manual';
  if (!['codex', 'gemini', 'manual'].includes(provider)) throw Error('Choose codex, gemini, or manual.');
  const configuredModel = safeLabel(options.model ?? env.BENCHMARK_MODEL, 'configured model');
  const effort = options.effort ?? env.BENCHMARK_EFFORT;
  const remote = options.remote ?? env.BENCHMARK_REMOTE ?? 'origin';
  const destination = destinationRemote(root, remote);
  const branch = options.branch ?? env.BENCHMARK_BRANCH ?? 'main';
  if (git(root, 'check-ref-format', '--branch', branch).trim() !== branch) throw Error('Supply a concrete branch name.');
  const page = options.page;
  if (page && (!page.startsWith('/') || page.startsWith('//') || /[\\\r\n]/.test(page))) throw Error('Use a local --page route such as /intro.');
  const staticDir = options['static-dir'];
  if (staticDir && staticDir !== '.') safePath(staticDir);
  const preview = options.preview;
  if (preview && (!/^https:\/\/[^/]*[^/]\/?.*$/.test(preview) || new URL(preview).username || new URL(preview).password ||
      new URL(preview).search || new URL(preview).hash)) throw Error('Preview must be a public HTTPS URL without credentials, query, or fragment.');
  if (options.existing) safePath(options.existing);
  return {
    source, key, provider, configuredModel, effort: effort && safeLabel(effort, 'reasoning effort'), remote, destination, branch,
    existing: options.existing, preview, page, staticDir, readySelector: options['ready-selector'],
    loadingSelector: options['loading-selector'], mobile: options.mobile, browser: absolute(options.browser ?? env.BENCHMARK_BROWSER)
  };
}

async function listRuns(state) {
  const names = await readdir(state).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return [];
  });
  return Promise.all(names.filter(name => /^[a-z0-9-]+\.json$/.test(name)).map(name => readJson(join(state, name))));
}

async function setupRun(root, state, options) {
  const source = await sourcePath(options.source, root);
  const prompt = options.prompt ? await readFile(absolute(options.prompt), 'utf8') : undefined;
  const category = Object.values(categories).find(folder => source.split(/[\\/]/).includes(folder));
  const key = chooseKey(prompt, options.key, basename(source), category);
  const config = resolveConfiguration(options, source, key, root, process.env);
  const id = runKey(options['run-id'] ?? randomUUID());
  const file = join(state, id + '.json');
  const previous = await isFile(file) ? await readJson(file) : undefined;
  if (previous && (!options.retry || JSON.stringify(previous.config) !== JSON.stringify(JSON.parse(JSON.stringify(config))))) {
    throw Error('This run ID already exists. Retry with --retry and the original configuration, or use a new run ID.');
  }
  const tracked = { id, config, attempts: previous?.attempts ?? [], excluded: [...new Set([
    ...(previous?.excluded ?? []), absolute(options.prompt), absolute(options.export), absolute(options.baseline)
  ].filter(Boolean))] };
  if (options['dry-run']) {
    if (command === 'import' && options.export) {
      const baseline = await readBaseline(options);
      tracked.attempts.push(summarizeExport(await readFile(absolute(options.export), 'utf8'),
        config.provider, { cumulative: options.cumulative, baseline }));
    }
    return publish(root, tracked, options);
  }
  if (command === 'run' && (!prompt || !config.effort || config.provider === 'manual')) {
    throw Error('run requires --prompt, --model, --effort and --provider codex or gemini.');
  }
  if (command === 'import' && (!options.export || config.provider === 'manual')) {
    throw Error('import requires --export and --provider codex or gemini.');
  }
  await mkdir(state, { recursive: true, mode: 0o700 });
  const lock = file + '.lock';
  try { await mkdir(lock); } catch (error) {
    if (error.code === 'EEXIST') throw Error('Run is already being recorded: ' + id);
    throw error;
  }
  try {
    await save(file, tracked, !previous);
    emit({ runId: id, source, key, model: config.configuredModel, effort: config.effort, provider: config.provider });
    let metrics;
    if (command === 'run') {
      metrics = await runProvider(tracked.config, prompt);
    } else if (options.export) {
      const baseline = await readBaseline(options);
      const raw = await readFile(absolute(options.export), 'utf8');
      const digest = hash(raw);
      if (tracked.attempts.some(attempt => attempt.importHash === digest)) {
        emit({ runId: id, duplicateImport: true });
        return;
      }
      metrics = { ...summarizeExport(raw, config.provider, { cumulative: options.cumulative, baseline }), importHash: digest };
    }
    if (metrics) {
      // The session ID and export digest stay in local Git administration state.
      const { session, ...measurement } = metrics;
      tracked.attempts.push(measurement);
      await save(file, tracked);
    }
    emit({ runId: id, ...aggregate(tracked.attempts) });
    if (metrics?.exitCode) process.exitCode = metrics.exitCode;
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

async function readBaseline(options) {
  const baseline = options.baseline ? await readJson(absolute(options.baseline)) : undefined;
  if (options.cumulative && (!baseline || !tokenFields.some(key => isCount(baseline[key])))) {
    throw Error('Cumulative exports require a measured --baseline JSON from before the run.');
  }
  if (baseline && Object.entries(baseline).some(([key, value]) => !tokenFields.includes(key) || !isCount(value))) {
    throw Error('Invalid cumulative baseline.');
  }
  return baseline;
}

async function runProvider(config, prompt) {
  const { provider, configuredModel, effort, source } = config;
  const command = provider === 'codex' ? 'codex' : 'gemini';
  // Do not resume a thread. In some Codex releases, resumed usage includes
  // earlier turns. Fresh invocations keep these counters scoped to this run.
  const childArgs = provider === 'codex'
    ? ['exec', '--json', '--sandbox', 'workspace-write', '--model', configuredModel, '-c', 'model_reasoning_effort=' + JSON.stringify(effort), '-']
    : ['--model', configuredModel, '--output-format', 'stream-json', '--prompt', 'Use the build instructions supplied on standard input.'];
  const started = performance.now();
  const child = spawn(command, childArgs, { cwd: source, stdio: ['pipe', 'pipe', 'pipe'] });
  const closed = new Promise(resolve => {
    child.on('error', () => resolve(1));
    child.on('close', code => resolve(code ?? 1));
  });
  child.stderr.resume();
  child.stdin.on('error', () => {});
  child.stdin.end(prompt);
  const data = collector(provider);
  let invalid = false;
  for await (const line of createInterface({ input: child.stdout, crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    try { data.accept(JSON.parse(line)); } catch { invalid = true; }
  }
  const exitCode = await closed;
  const telemetry = invalid ? { usage: {}, complete: false } : data.summarize();
  if (exitCode) console.error('The provider command failed. Check the CLI install, sign-in, and build output.');
  if (invalid) console.error('The provider stream was malformed. Provider usage was omitted.');
  return { ...telemetry, exitCode, elapsedMs: Math.round(performance.now() - started) };
}

async function publish(root, tracked, options) {
  const { config, id } = tracked;
  if (options['dry-run'] && !config.destination) throw Error('Destination is unavailable.');
  const { source, destination, branch } = config;
  const { output: files, ignored, revision } = await sourceFiles(source, new Set(tracked.excluded));
  const head = branchHead(root, destination, branch);
  try { git(root, 'cat-file', '-e', head + '^{commit}'); } catch {
    git(root, 'fetch', '--no-tags', destination, head);
  }
  const temp = await mkdtemp(join(tmpdir(), 'benchmark-publish-'));
  const checkout = join(temp, 'checkout');
  let attached = false;
  try {
    git(root, 'worktree', 'add', '--detach', checkout, head);
    attached = true;
    const catalog = await loadCatalog(checkout);
    const category = await categoryFor(checkout, catalog, config.key);
    const modelKey = slug(config.configuredModel).slice(0, 64);
    if (!modelKey) throw Error('The configured model must have an alphanumeric model key.');
    const entries = catalog.entries;
    const byRun = entries.filter(entry => entry.runId === id);
    if (byRun.length > 1) throw Error('The catalog contains multiple records for this run ID.');
    const recorded = byRun[0];
    const path = safePath(recorded?.path ?? config.existing ??
      category + '/' + [modelKey, config.effort && slug(config.effort).slice(0, 32), id].filter(Boolean).join('-'));
    if (path.split('/').length !== 2 || path.split('/')[0] !== category) {
      throw Error('Expected a submission directly inside ' + category + '. Proposed path: ' + path);
    }
    const matches = entries.filter(entry => typeof entry.path === 'string' && entry.path.toLowerCase() === path.toLowerCase());
    if (matches.length > 1 || (matches[0] && matches[0].path !== path)) throw Error('Catalog path collision: ' + path);
    const prior = matches[0];
    if (prior && (prior.key !== config.key || (prior.runId && prior.runId !== id))) {
      throw Error('The destination belongs to another benchmark run: ' + path);
    }
    if (recorded && (recorded.key !== config.key || recorded.configuredModel !== config.configuredModel ||
        recorded.effort !== config.effort)) throw Error('The run ID was published with different metadata.');
    const target = join(checkout, path);
    const targetEntries = await readdir(dirname(target)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return [];
    });
    const caseMatch = targetEntries.find(name => name.toLowerCase() === basename(target).toLowerCase());
    if (caseMatch && (caseMatch !== basename(target) || !prior && !config.existing)) {
      throw Error('Refusing to replace an existing submission: ' + path);
    }
    if (config.existing && !targetEntries.includes(basename(target))) throw Error('--existing must identify a checked-in submission.');
    if (caseMatch && !(await lstat(target)).isDirectory()) throw Error('The submission target is not a directory.');
    const measurement = aggregate(tracked.attempts);
    const screenshot = path + '/screenshots/hero.webp';
    const plan = {
      repository: config.remote, branch, path, id, provider: config.provider,
      configuredModel: config.configuredModel, effort: config.effort ?? null, ...measurement,
      files: [...files.map(file => path + '/' + file.path), screenshot,
        ...(config.mobile ? [path + '/screenshots/mobile.webp (if available)'] : []), 'benchmark.json'],
      removed: git(checkout, 'ls-files', '-z', '--', path).split('\0').filter(name => name &&
        ![screenshot, path + '/screenshots/mobile.webp'].includes(name) &&
        !files.some(file => name === path + '/' + file.path)),
      excluded: ignored
    };
    if (options['dry-run']) return emit(plan);

    const previousHero = join(target, 'screenshots', 'hero.webp');
    const previousMobile = join(target, 'screenshots', 'mobile.webp');
    const priorPath = await isFile(previousHero) ? previousHero
      : typeof prior?.screenshot === 'string' && prior.screenshot.startsWith(path + '/') ? join(checkout, safePath(prior.screenshot)) : null;
    const captures = join(temp, 'captures');
    await mkdir(captures);
    const browser = options.browser ? absolute(options.browser) : config.browser;
    let capture;
    let evidenceRevision = revision;
    let preserved = false;
    const build = join(temp, 'build');
    await writeSource(build, files);
    const site = await prepareSite(build, config);
    try {
      capture = await takeCaptures(site, captures, { ...config, browser });
    } catch (error) {
      if (!priorPath || !await isFile(priorPath)) throw Error('Hero capture failed and no previous hero is available. ' + error.message.split('\n')[0]);
      const previous = await realpath(priorPath);
      if (!within(target, previous)) throw Error('The previous screenshot escapes its submission.');
      const sharp = (await import('sharp')).default;
      const saved = join(captures, 'hero.webp');
      await rm(saved, { force: true });
      if (previous.endsWith('.webp')) await copyFile(previous, saved);
      else await sharp(previous, { failOn: 'error' }).webp({ lossless: true }).toFile(saved);
      capture = { ...await verifyImage(saved, { hero: true }), extra: [] };
      const relative = path + '/' + previous.slice(target.length + 1).replaceAll('\\', '/');
      evidenceRevision = prior?.evidence?.hero?.revision ??
        (git(checkout, 'log', '-1', '--format=%H', '--', relative).trim() || head);
      preserved = true;
      console.error('Capture failed. Preserving the previous hero from revision ' + evidenceRevision + '. ' + error.message.split('\n')[0]);
      if (await isFile(previousMobile)) {
        try {
          await verifyImage(previousMobile);
          await copyFile(previousMobile, join(captures, 'mobile.webp'));
          capture.extra.push('mobile.webp');
        } catch { /* Invalid optional evidence is excluded. */ }
      }
    }

    await rm(target, { recursive: true, force: true });
    await writeSource(target, files);
    await mkdir(join(target, 'screenshots'), { recursive: true });
    for (const name of ['hero.webp', ...capture.extra]) {
      await copyFile(join(captures, name), join(target, 'screenshots', name));
      await verifyImage(join(target, 'screenshots', name), { hero: name === 'hero.webp' });
    }
    const entry = {
      ...prior, path, key: config.key, modelKey: prior?.modelKey ?? modelKey, runId: id, provider: config.provider,
      configuredModel: config.configuredModel, ...(config.effort && { effort: config.effort }), screenshot,
      ...(config.preview && { preview: config.preview }),
      ...measurement,
      sourceRevision: revision,
      evidence: {
        ...prior?.evidence,
        hero: { path: screenshot, revision: evidenceRevision, width: capture.width, height: capture.height, preserved },
        ...(capture.extra.length && { mobile: {
          path: path + '/screenshots/mobile.webp', revision: preserved
            ? prior?.evidence?.mobile?.revision ?? evidenceRevision : revision
        } })
      }
    };
    if (!capture.extra.length) delete entry.evidence.mobile;
    if (measurement.resolvedModel) delete entry.resolvedModels;
    if (measurement.resolvedModels) delete entry.resolvedModel;
    if (prior) entries[entries.indexOf(prior)] = entry;
    else entries.push(entry);
    await writeFile(join(checkout, 'benchmark.json'), format(catalog));
    // A submission's own .gitignore may include built or generated evidence.
    const addPaths = [...files.map(file => file.path), ...['hero.webp', ...capture.extra].map(name => 'screenshots/' + name)];
    for (let i = 0; i < addPaths.length; i += 32) {
      git(checkout, 'add', '-f', '--', ...addPaths.slice(i, i + 32).map(file => path + '/' + file));
    }
    git(checkout, 'add', '-A', '--', path, 'benchmark.json');
    const staged = git(checkout, 'diff', '--cached', '--name-only', '-z').split('\0').filter(Boolean);
    if (staged.some(name => name !== 'benchmark.json' && !name.startsWith(path + '/'))) throw Error('Unexpected staged path.');
    if (staged.length) git(checkout, 'commit', '-m', 'Publish benchmark ' + config.key + ' (' + id + ')');
    const commit = git(checkout, 'rev-parse', 'HEAD').trim();
    if (options['no-push']) {
      const ref = 'refs/heads/benchmark-publish/' + id;
      git(root, 'update-ref', ref, commit);
      emit({ path, commit, ref, screenshot, evidenceRevision, preserved, pushed: false });
      return;
    }
    if (staged.length) {
      try { git(checkout, 'push', destination, 'HEAD:refs/heads/' + branch); } catch {
        const ref = 'refs/heads/benchmark-publish/' + id;
        git(root, 'update-ref', ref, commit);
        throw Error('Push did not succeed. Commit retained on ' + ref +
          '. Check Git authentication or branch rules, then rerun publish with the same run ID.');
      }
    }
    if (branchHead(root, destination, branch) !== commit) {
      throw Error('Could not verify the destination branch at ' + commit + '. Inspect the branch before retrying.');
    }
    emit({ path, commit, screenshot, evidenceRevision, preserved, pushed: true });
  } finally {
    try { if (attached) git(root, 'worktree', 'remove', '--force', checkout); }
    finally { await rm(temp, { recursive: true, force: true }); }
  }
}

async function main() {
  if (!command || command === '--help') {
    console.log('Usage: node .benchmark/publisher/publish.mjs <run|start|import|publish> [options]\nSee AGENTS.md for examples.');
    return;
  }
  const { values: options } = parseArgs({
    args, options: Object.fromEntries(Object.entries(definitions).map(([key, type]) => [key, { type }]))
  });
  const root = await realpath(git(dirname(fileURLToPath(import.meta.url)),
    'rev-parse', '--show-toplevel').trim());
  const gitDir = git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim();
  const state = join(gitDir, 'benchmark-publisher', 'runs');
  if (['run', 'start', 'import'].includes(command)) return setupRun(root, state, options);
  if (command !== 'publish') throw Error('Use run, start, import, or publish.');
  let tracked;
  if (options['run-id']) {
    tracked = await readJson(join(state, runKey(options['run-id']) + '.json')).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      throw Error('Unknown run ID. Start or import the run first.');
    });
  } else {
    const source = await sourcePath(options.source, root);
    const matching = (await listRuns(state)).filter(run => run.config.source === source);
    if (matching.length !== 1) {
      throw Error('Select a run with --run-id. ' + (matching.length ? 'Matching runs: ' + matching.map(run => run.id).join(', ')
        : 'No tracked run for this source. Use start or import first.'));
    }
    [tracked] = matching;
  }
  if (Object.keys(options).some(key => !['run-id', 'source', 'dry-run', 'no-push', 'browser'].includes(key))) {
    throw Error('The run already holds its build, category, provider, and destination settings.');
  }
  const lock = join(state, tracked.id + '.json.lock');
  try { await mkdir(lock); } catch (error) {
    if (error.code === 'EEXIST') throw Error('The run is being recorded or published. Retry after the active command ends.');
    throw error;
  }
  try {
    tracked = await readJson(join(state, tracked.id + '.json'));
    await publish(root, tracked, options);
  } finally {
    await rm(lock, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error.message.split('\n')[0]); process.exitCode = 1; });
