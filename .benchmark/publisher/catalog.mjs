import { lstat, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { safePath, slug } from './files.mjs';

export const categories = { 'rolex-submariner': 'rolex submariner', 'airpods-max': 'airpods max' };
const pathForKey = key => categories[key] ?? key;
const exists = async path => !!await lstat(path).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});

export function chooseKey(prompt, explicit, sourceName, known) {
  const markers = (prompt ?? '').split(/\r?\n/).map(line => line.match(/^\s*Benchmark\s*:\s*(.*?)\s*$/i)?.[1])
    .filter(value => value !== undefined);
  const keys = [...new Set([...markers, ...(explicit ? [explicit] : [])])];
  const valid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (keys.length === 1 && keys[0].length <= 64 && valid.test(keys[0])) return keys[0];
  const hints = keys.filter(key => valid.test(key) && key.length <= 64);
  const proposed = hints.length ? hints : [Object.keys(categories).find(key => known === categories[key]) ?? (slug(sourceName) || 'new-category')];
  throw Error('Benchmark key is missing, invalid, or ambiguous. Proposed destination: ' +
    proposed.map(key => pathForKey(key) + '/<model>-<run-id>').join(' or ') +
    '. Use exactly one Benchmark: <key> line or --key <key>. No run was created.');
}

export async function loadCatalog(root) {
  const file = join(root, 'benchmark.json');
  if (!await exists(file)) return { version: 1, entries: await discoverLegacy(root) };
  const catalog = JSON.parse(await readFile(file, 'utf8'));
  if (!catalog || !Array.isArray(catalog.entries)) throw Error('benchmark.json must contain an entries array.');
  return catalog;
}

export async function categoryFor(root, catalog, key) {
  const known = categories[key];
  const paths = new Set(catalog.entries.filter(entry => entry.key === key && typeof entry.path === 'string')
    .map(entry => safePath(entry.path).split('/')[0]));
  if (paths.size > 1 || (known && paths.size && !paths.has(known))) {
    throw Error('Ambiguous category for ' + key + '. Proposed destinations: ' + [...new Set([known, ...paths].filter(Boolean))]
      .map(path => path + '/<model>-<run-id>').join(', ') + '. Resolve the catalog before publishing.');
  }
  const folder = safePath(known ?? [...paths][0] ?? key);
  if (folder.includes('/') || folder.startsWith('.')) throw Error('Expected a category at the repository root.');
  const matching = (await readdir(root)).filter(path => path.toLowerCase() === folder.toLowerCase() && path !== folder);
  if (matching.length) throw Error('Category case collision. Proposed destination: ' + folder + '/<model>-<run-id>.');
  if (await exists(join(root, folder)) && !(await lstat(join(root, folder))).isDirectory()) {
    throw Error('Category path is not a directory: ' + folder);
  }
  return folder;
}

async function discoverLegacy(root) {
  const entries = [];
  for (const folder of (await readdir(root, { withFileTypes: true })).filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))) {
    const key = Object.keys(categories).find(key => categories[key] === folder.name) ?? slug(folder.name);
    for (const item of (await readdir(join(root, folder.name), { withFileTypes: true })).filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))) {
      const path = safePath(folder.name + '/' + item.name);
      const dir = join(root, path);
      const site = ['index.html', 'package.json', 'dist/index.html', 'build/index.html', 'out/index.html'];
      if (!(await Promise.all(site.map(name => exists(join(dir, name))))).some(Boolean)) continue;
      const candidates = ['screenshots/hero.webp', 'screenshots/hero.png', 'screenshots/hero.jpg', 'hero.webp', 'hero.png',
        'screenshots/desktop-01-hero.png', 'qa/reports/prod-verify-desktop.png',
        'qa/reports/final-site-hero.webp', 'qa/screenshots/desktop/p0000-final.png'];
      const at = (await Promise.all(candidates.map(name => exists(join(dir, name))))).indexOf(true);
      entries.push({ path, key, modelKey: slug(item.name), ...(at >= 0 && { screenshot: path + '/' + candidates[at] }) });
    }
  }
  return entries.sort((a, b) => a.path.localeCompare(b.path, 'en'));
}
