import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { lstat, readFile, realpath, rm } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import spawn from 'cross-spawn';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { within } from './files.mjs';

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4'
};
export const isFile = async path => (await lstat(path).catch(error => {
  if (error.code !== 'ENOENT') throw error;
}))?.isFile() ?? false;

function run(command, args, cwd) {
  // Build in a disposable copy without forwarding provider or Git credentials.
  const keep = /^(path|pathExt|systemroot|windir|comspec|temp|tmp|tmpdir|processor_architecture|home|userprofile|appdata|localappdata|npm_config_(registry|cache|proxy|https_proxy|noproxy)|https?_proxy|no_proxy|node_extra_ca_certs|ssl_cert_file)$/i;
  const env = { CI: 'true', NPM_CONFIG_USERCONFIG: join(cwd, '.benchmark-empty-npmrc'), ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => keep.test(name))
  ) };
  return new Promise((resolve, reject) => {
    const process = spawn(command, args, { cwd, env, stdio: ['ignore', 'ignore', 'ignore'], timeout: 300_000 });
    process.on('error', reject);
    process.on('close', code => code === 0 ? resolve() : reject(Error(command + ' ' + args.join(' ') +
      ' failed. Run it in the submission checkout to diagnose the build.')));
  });
}

export async function prepareSite(folder, config) {
  const { staticDir } = config;
  const candidates = ['dist', 'build', 'out'];
  if (!staticDir && await isFile(join(folder, 'package.json'))) {
    const pkg = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'));
    if (pkg.scripts?.build) {
      const lock = await isFile(join(folder, 'package-lock.json')) || await isFile(join(folder, 'npm-shrinkwrap.json'));
      if (await isFile(join(folder, 'pnpm-lock.yaml'))) await run('pnpm', ['install', '--frozen-lockfile'], folder);
      else if (await isFile(join(folder, 'yarn.lock'))) {
        const modern = typeof pkg.packageManager === 'string' && /^yarn@[2-9]/.test(pkg.packageManager);
        await run('yarn', ['install', modern ? '--immutable' : '--frozen-lockfile'], folder);
      } else await run('npm', lock ? ['ci', '--no-audit', '--no-fund'] : ['install', '--no-package-lock', '--no-audit', '--no-fund'], folder);
      for (const dir of candidates) await rm(join(folder, dir), { recursive: true, force: true });
      const manager = await isFile(join(folder, 'pnpm-lock.yaml')) ? 'pnpm'
        : await isFile(join(folder, 'yarn.lock')) ? 'yarn' : 'npm';
      await run(manager, ['run', 'build'], folder);
      for (const dir of candidates) if (await isFile(join(folder, dir, 'index.html'))) return join(folder, dir);
      throw Error('The build must produce dist/index.html, build/index.html, or out/index.html.');
    }
  }
  for (const name of staticDir ? [staticDir] : [...candidates, '.']) {
    const dir = resolve(folder, name);
    if (!await isFile(join(dir, 'index.html'))) continue;
    if (!within(folder, await realpath(dir))) throw Error('Static directory escapes the submission.');
    return dir;
  }
  throw Error('No static index.html or supported build output was found.');
}

async function serve(folder) {
  const root = await realpath(folder);
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const path = await realpath(resolve(root, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname)));
      if (!within(root, path) || !await isFile(path)) throw Error('Not found');
      res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' });
      createReadStream(path).on('error', () => res.destroy()).pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(404);
      res.end();
    }
  });
  await new Promise((done, reject) => server.once('error', reject).listen(0, '127.0.0.1', done));
  return { server, origin: 'http://127.0.0.1:' + server.address().port };
}

export async function verifyImage(file, { hero = false } = {}) {
  const image = sharp(file, { failOn: 'error', limitInputPixels: 30_000_000 });
  const { width, height, format } = await image.metadata();
  if (format !== 'webp' || !width || !height || width < (hero ? 960 : 320) || height < (hero ? 540 : 180)) {
    throw Error('Expected a decodable WebP with a usable viewport size.');
  }
  const { channels } = await image.stats();
  if (channels.slice(0, 3).every(channel => channel.stdev < 1.8)) throw Error('The capture appears blank.');
  return { width, height };
}

async function capture(browser, origin, config, viewport, file) {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 700, hasTouch: viewport.width < 700 });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('response', response => {
      if (response.status() >= 400 && response.url().startsWith(origin + '/') &&
          ['document', 'script', 'stylesheet'].includes(response.request().resourceType())) errors.push(response.status());
    });
    // Capture the isolated local build. It receives no authenticated browser state.
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin || url.protocol === 'https:' ? route.continue() : route.abort();
    });
    const response = await page.goto(origin + (config.page ?? '/'), { waitUntil: 'load', timeout: 35_000 });
    if (!response?.ok() || new URL(page.url()).origin !== origin) throw Error('The submission did not load from the local build.');
    if (config.readySelector) await page.locator(config.readySelector).first().waitFor({ state: 'visible', timeout: 30_000 });
    await page.waitForFunction(extra => {
      const visible = node => {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return rect.width > 12 && rect.height > 10 && rect.right > 0 && rect.bottom > 0 &&
          rect.left < innerWidth && rect.top < innerHeight && style.visibility !== 'hidden' && Number(style.opacity) > 0.02;
      };
      const selectors = '[data-loading-overlay], .loader, [aria-busy="true"], [class*="preloader" i], [id*="preloader" i], [class*="loading-screen" i], [id*="loading-screen" i]';
      if (extra && [...document.querySelectorAll(extra)].some(visible)) return false;
      if ([...document.querySelectorAll(selectors)].some(node => {
        const rect = node.getBoundingClientRect();
        return visible(node) && rect.width > innerWidth * 0.5 && rect.height > innerHeight * 0.4;
      })) return false;
      const content = [...document.querySelectorAll('h1, h2, main, [role=main], canvas, svg, video, img')];
      return content.some(node => visible(node) &&
        (node.tagName !== 'IMG' || (node.complete && node.naturalWidth > 0)) &&
        (!['MAIN', 'H1', 'H2'].includes(node.tagName) || node.textContent.trim().length > 0));
    }, config.loadingSelector, { timeout: 32_000 });
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 1500))]));
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    if (errors.length) throw Error('The local page returned an error for a script, stylesheet, or document.');
    const image = await page.screenshot({ type: 'png', timeout: 18_000, animations: 'allow' });
    await sharp(image).webp({ quality: 89 }).toFile(file);
    return verifyImage(file, { hero: viewport.width >= 960 });
  } finally {
    await context.close();
  }
}

export async function takeCaptures(folder, output, config) {
  const { server, origin } = await serve(folder);
  let browser;
  try {
    browser = await chromium.launch({
      ...(config.browser && { executablePath: config.browser }),
      args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    });
    const hero = await capture(browser, origin, config, { width: 1440, height: 900 }, join(output, 'hero.webp'));
    const extra = [];
    if (config.mobile) {
      try {
        await capture(browser, origin, config, { width: 390, height: 844 }, join(output, 'mobile.webp'));
        extra.push('mobile.webp');
      } catch (error) {
        await rm(join(output, 'mobile.webp'), { force: true });
        console.error('Optional mobile capture failed:', error.message.split('\n')[0]);
      }
    }
    return { ...hero, extra };
  } finally {
    try { await browser?.close(); } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
  }
}
