import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import chromium from '@sparticuz/chromium';
import { chromium as playwright } from 'playwright-core';

const root = process.cwd();
const output = join(root, '.benchmark-site');
const staging = await mkdtemp(join(tmpdir(), 'benchmark-previews-'));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const revision = git('rev-parse', 'HEAD').trim();
const tree = new Map(git('ls-tree', '-rtz', revision).split('\0').filter(Boolean).map(line => {
  const tab = line.indexOf('\t');
  const [mode, type, sha] = line.slice(0, tab).split(' ');
  return [line.slice(tab + 1), { mode, type, sha }];
}));
const builtFolders = ['dist', 'build', 'out'];
const projects = [...tree].filter(([path, file]) => {
  const parts = path.split('/');
  return file.type === 'tree' && parts.length === 2 && parts.every(part => !part.startsWith('.'))
    && ['index.html', 'package.json', ...builtFolders.map(folder => folder + '/index.html')]
      .some(name => tree.get(path + '/' + name)?.type === 'blob');
});
const run = promisify(execFile);
const envNames = ['PATH', 'HOME', 'TMPDIR', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy',
  'no_proxy', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'];
const env = { CI: 'true', ...Object.fromEntries(envNames.filter(key => process.env[key]).map(key => [key, process.env[key]])) };
const blocked = /^(?:\.(?:env(?:\.|$)|git(?:\/|$)|npmrc$)|node_modules$|\.vercel$)/i;

async function copySafe(from, to) {
  await cp(from, to, {
    recursive: true,
    filter: async path => !blocked.test(basename(path)) && !(await lstat(path)).isSymbolicLink()
  });
}

const exists = async path => (await lstat(path).catch(() => null))?.isFile();
async function buildEntry([id, { sha: treeSha }]) {
  const key = createHash('sha256').update(id + '\0' + treeSha).digest('hex').slice(0, 16);
  const relative = 'runs/' + key + '/';
  const destination = join(output, relative);
  const original = join(root, id);
  const folder = join(staging, key);
  const result = { id, treeSha };
  try {
    const pkg = tree.has(id + '/package.json')
      ? JSON.parse(await readFile(join(original, 'package.json'), 'utf8')) : {};
    let site;
    if (pkg.scripts?.build) {
      await copySafe(original, folder);
      const manager = ['pnpm', 'yarn'].find(name => pkg.packageManager?.startsWith(name + '@'))
        || (await exists(join(folder, 'pnpm-lock.yaml')) ? 'pnpm'
          : await exists(join(folder, 'yarn.lock')) ? 'yarn' : 'npm');
      const npmArgs = await exists(join(folder, 'package-lock.json')) || await exists(join(folder, 'npm-shrinkwrap.json'))
        ? ['ci'] : ['install', '--no-package-lock'];
      const runner = (args, timeout) => run(manager === 'npm' ? 'npm' : 'corepack',
        manager === 'npm' ? args : [manager, ...args], { cwd: folder, env, timeout, maxBuffer: 2 * 1024 * 1024 });
      const install = { npm: [...npmArgs, '--no-audit', '--no-fund'], pnpm: ['install', '--frozen-lockfile'], yarn: ['install'] };
      await runner(install[manager], 150_000);
      for (const name of builtFolders) await rm(join(folder, name), { recursive: true, force: true });
      const vite = /(?:^|\s)vite\s+build(?:\s|$)/.test(pkg.scripts.build);
      const args = ['run', 'build'];
      if (vite) args.push(...manager === 'npm' ? ['--', '--base=./'] : ['--base=./']);
      await runner(args, 150_000);
      for (const name of builtFolders) {
        if (await exists(join(folder, name, 'index.html'))) {
          site = join(folder, name);
          break;
        }
      }
      if (!site) throw Error('The build did not produce index.html in dist, build, or out.');
    } else {
      const name = builtFolders.find(name => tree.has(id + '/' + name + '/index.html'));
      if (name) site = join(original, name);
      else if (tree.has(id + '/index.html')) site = original;
      else throw Error('Publish a static index.html, add a build script, or configure a hosted preview.');
    }
    await copySafe(site, destination);
    const index = join(destination, 'index.html');
    const html = await readFile(index, 'utf8');
    // Standalone submissions sometimes expect their assets at the domain root.
    await writeFile(index, html.replace(/(\b(?:src|href)\s*=\s*["'])\/(?!\/)/gi, '$1./'));
    console.log('Built ' + id);
    return { ...result, status: 'built', path: relative + 'index.html', key };
  } catch (error) {
    const message = (error.stderr || error.message || String(error)).trim().split('\n').slice(-10).join('\n');
    console.error('Preview build failed for %s\n%s', id, message);
    await rm(destination, { recursive: true, force: true });
    return { ...result, status: 'failed' };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.wasm': 'application/wasm' };
async function smokeTest(entries) {
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const path = resolve(output, '.' + pathname);
      if (!path.startsWith(output + sep)) throw Error('Invalid path');
      const bytes = await readFile(path);
      res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args });
    for (const entry of entries.filter(entry => entry.status === 'built')) {
      // A fresh context keeps each submission's state isolated during QA.
      const context = await browser.newContext({ viewport: { width: 1024, height: 640 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        const type = response.request().resourceType();
        if (response.url().startsWith(origin + '/') && response.status() >= 400 && ['script', 'stylesheet', 'document'].includes(type)) {
          errors.push(response.status() + ' ' + response.url());
        }
      });
      try {
        const response = await page.goto(origin + '/' + entry.path, { waitUntil: 'domcontentloaded', timeout: 12_000 });
        if (!response?.ok()) throw Error('Preview HTML failed to load.');
        await page.waitForFunction(() => {
          if (document.body?.innerText.trim()) return true;
          return [...document.querySelectorAll('canvas,img,video,svg')].some(element => {
            const { width, height } = element.getBoundingClientRect();
            return width > 12 && height > 12;
          });
        }, null, { timeout: 9_000 });
        // Wait for canvas initialization, Web fonts and above-the-fold assets.
        await page.waitForLoadState('load', { timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(1400);
        if (errors.length) throw Error(errors[0]);
        entry.status = 'ready';
        console.log('Verified ' + entry.id);
        const image = 'captures/' + entry.key + '.jpg';
        try {
          await page.screenshot({ path: join(output, image), type: 'jpeg', quality: 82, timeout: 12_000 });
          entry.screenshot = image;
        } catch (error) {
          console.warn('Screenshot unavailable for %s: %s', entry.id, error.message);
        }
      } catch (error) {
        entry.status = 'review';
        console.warn('Preview needs review for %s: %s', entry.id, error.message);
      } finally {
        await context.close();
      }
    }
  } catch (error) {
    console.warn('Browser verification unavailable in this build: %s', error.message);
  } finally {
    await browser?.close();
    server.close();
  }
}

try {
  await rm(output, { recursive: true, force: true });
  await mkdir(join(output, 'captures'), { recursive: true });
  const entries = [];
  for (let index = 0; index < projects.length; index += 3) {
    entries.push(...await Promise.all(projects.slice(index, index + 3).map(buildEntry)));
  }
  await smokeTest(entries);
  await writeFile(join(output, 'preview-index.json'), JSON.stringify({ revision, entries }, null, 2) + '\n');
  const counts = Object.fromEntries(['ready', 'built', 'review', 'failed'].map(status =>
    [status, entries.filter(entry => entry.status === status).length]));
  console.log(JSON.stringify(counts));
} finally {
  await rm(staging, { recursive: true, force: true });
}
