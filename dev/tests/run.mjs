#!/usr/bin/env node
// Serves the app (repository root) on a free local port, then runs each browser test
// with and without reduced motion. Exits non-zero if any run fails.
// Usage (from dev/): npm test        Optional: SHOTS_DIR=/path to keep screenshots.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

const server = createServer(async (req, res) => {
  try {
    let file = normalize(join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const APP_URL = `http://127.0.0.1:${server.address().port}/`;

let failed = 0;
for (const test of ['mvp-test.cjs', 'motion-test.cjs']) {
  for (const RM of ['0', '1']) {
    console.log(`\n=== ${test} (reduced motion ${RM === '1' ? 'on' : 'off'}) at ${APP_URL}`);
    // spawn (not spawnSync) so this process keeps serving files while the test runs.
    const r = await new Promise((done) => {
      spawn(process.execPath, [join(HERE, test)], { stdio: 'inherit', env: { ...process.env, APP_URL, RM } })
        .on('exit', (code) => done(code));
    });
    if (r !== 0) { failed++; console.log(`FAILED: ${test} RM=${RM} (exit ${r})`); }
  }
}
server.close();
console.log(failed ? `\n${failed} test run(s) failed` : '\nAll test runs passed');
process.exitCode = failed ? 1 : 0;
