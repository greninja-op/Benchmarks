import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { execFileSync } from 'node:child_process';

export function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 24 * 1024 * 1024,
    env: { ...process.env, GIT_LITERAL_PATHSPECS: '1' }
  });
}
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const within = (root, candidate) => {
  const path = relative(root, candidate);
  return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path);
};
const forbiddenPath = /^(?:node_modules|\.git|\.benchmark|\.openai|\.vercel|\.next|\.cache|coverage|\.codex|\.gemini|\.claude|\.agents|\.npmrc|\.netrc|\.pypirc|\.yarnrc(?:\.yml)?|\.env(?:\..*)?|id_(?:rsa|ed25519)(?:\.pub)?|.*\.(?:jsonl|ndjson|log|pem|key|pfx|p12)|.*(?:transcript|credentials|private[-_]?key|service[-_]?account|session[-_]?export|tool[-_]?output|rollout).*\.(?:json|txt|yaml|yml|md))$/i;
const secrets = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{35,}|sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{42,}|AIza[A-Za-z0-9_-]{35}|AKIA[A-Z0-9]{16})\b/;
const textFile = /(?:\.(?:json|js|jsx|ts|tsx|mjs|cjs|html|css|xml|svg|txt|md|toml|ya?ml|ini|py|sh|cmd|ps1)|^\.gitignore)$/i;
const capturePaths = new Set(['screenshots/hero.webp', 'screenshots/mobile.webp']);

export function safePath(path) {
  if (typeof path !== 'string' || path.length > 350 || path.split('/').some(part =>
    !part || part === '.' || part === '..' || /[<>:"\\|?*\x00-\x1f]/.test(part) || /[ .]$/.test(part) ||
    /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) {
    throw Error('Unsafe or nonportable repository path: ' + path);
  }
  return path;
}

export function sensitive(path, bytes) {
  if (path.split('/').some(part => forbiddenPath.test(part))) return true;
  if (!textFile.test(path)) return false;
  const content = bytes.toString('utf8');
  if (secrets.test(content)) return true;
  return /(?:^|\n)\s*\{\s*"(?:type|timestamp)"\s*:\s*"(?:thread\.started|turn\.completed|session_meta|response_item|tool_result|tool_use)"/.test(content)
    || /"(?:thread_id|session_id)"\s*:\s*"[^"]+"[\s\S]{0,5000}"(?:messages|transcript)"\s*:\s*\[/.test(content)
    || (path.endsWith('.json') && /"response"\s*:\s*"/.test(content) && /"stats"\s*:\s*\{\s*"models"\s*:/.test(content));
}

async function listFiles(root) {
  const result = [];
  const walk = async (dir, prefix = '') => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (forbiddenPath.test(entry.name)) continue;
      const path = prefix + entry.name;
      if (entry.isDirectory()) await walk(join(dir, entry.name), path + '/');
      else result.push(path);
    }
  };
  await walk(root);
  return result;
}

export async function sourceFiles(root, exclusions) {
  let gitRoot;
  try { gitRoot = git(root, 'rev-parse', '--show-toplevel').trim(); } catch { /* A standalone directory is supported. */ }
  const files = gitRoot ? git(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '.')
    .split('\0').filter(Boolean) : await listFiles(root);
  const ignored = [];
  const output = [];
  const seen = new Set();
  for (const path of [...new Set(files)].sort()) {
    if (capturePaths.has(path)) continue;
    if (path.split('/').some(part => forbiddenPath.test(part)) || exclusions.has(join(root, path))) {
      ignored.push(path);
      continue;
    }
    safePath(path);
    const absolute = join(root, path);
    const stat = await lstat(absolute).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!stat) continue;
    if (!stat.isFile() || !within(root, await realpath(absolute))) throw Error('Source contains a nonregular file: ' + path);
    if (stat.size > 90 * 1024 * 1024) throw Error('Source file exceeds the 90 MiB publisher limit: ' + path);
    const bytes = await readFile(absolute);
    if (sensitive(path, bytes)) throw Error('Potential credential or transcript in source file: ' + path);
    if (seen.has(path.toLowerCase())) throw Error('Case-insensitive path collision: ' + path);
    seen.add(path.toLowerCase());
    output.push({ path, bytes, mode: stat.mode });
  }
  if (!output.length) throw Error('The submission contains no eligible files.');
  const revision = hash(JSON.stringify(output.map(file => [file.path, hash(file.bytes)])));
  return { output, ignored, revision };
}

export async function writeSource(root, files) {
  for (const { path, bytes, mode } of files) {
    const target = join(root, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes, { mode });
  }
}
