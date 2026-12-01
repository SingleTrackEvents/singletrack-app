#!/usr/bin/env node
// Run every crash test against this checkout: node tools/crashtest/run.js   (about an hour and a half; README.md beside this file)
// EVENT=<id> picks the event (default buffalo-2027): EVENT=buller-2026 node tools/crashtest/run.js quick
// It serves the apps itself on http://127.0.0.1:8765/, the stand-in feeds on :8766 and the Worker's stand-in on :8787
// (APP_PORT, FEEDS_PORT and WORKER_PORT move them),
// runs each test in turn, and ends with the list of problems found (and a non-zero exit code if there are any).
//   node tools/crashtest/run.js quick     the short set (about 25 minutes): inputs for each app, the feeds, no signal
//   node tools/crashtest/run.js only inputs.js runner     one test (here the runner app's inputs)
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '../..'), HERE = __dirname;
const EV = require('./event');
const APP_PORT = +(process.env.APP_PORT || 8765), FEEDS_PORT = +(process.env.FEEDS_PORT || 8766), WORKER_PORT = +(process.env.WORKER_PORT || 8787);
const ENV = Object.assign({}, process.env, {
  EVENT: EV.EVENT, APP_PORT: String(APP_PORT), FEEDS_PORT: String(FEEDS_PORT), WORKER_PORT: String(WORKER_PORT),
  GPT_URL: `http://127.0.0.1:${APP_PORT}/`, FEEDS: `http://127.0.0.1:${FEEDS_PORT}/`, WORKER: `http://127.0.0.1:${WORKER_PORT}`,
  RC_PASSWORD: 'local-test'
});
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', md: 'text/plain; charset=utf-8', txt: 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, buf) => { if (err) { res.writeHead(404); res.end('not found'); return; } res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(buf); });
});
const quick = process.argv[2] === 'quick';
// The Worker's stand-in (worker-local.mjs) keeps its database with Node's own SQLite, which came in Node 22.5.
const [NMAJ, NMIN] = process.versions.node.split('.').map(Number), HAS_WORKER = NMAJ > 22 || (NMAJ === 22 && NMIN >= 5);
const TESTS = process.argv[2] === 'only' ? [process.argv.slice(3)] : [
  ['inputs.js', 'staff'], ['inputs.js', 'map'], ['inputs.js', 'field'], ['inputs.js', 'runner'], ['feeds-gps-clock.js', 'feeds'], ['offline.js'],
  ['live.js', 'demo'], ...(HAS_WORKER ? [['worker-test.mjs'], ['live.js', 'worker']] : []),
  ...(quick ? [] : [['inputs.js', 'storage'], ['feeds-gps-clock.js', 'gps'], ['feeds-gps-clock.js', 'clock'], ['monkey.js']])
];
const run = (file, args) => new Promise(done => {
  const out = [], c = spawn(process.execPath, [path.join(HERE, file), ...args], { env: ENV });
  c.stdout.on('data', d => { process.stdout.write(d); out.push(String(d)); }); c.stderr.on('data', d => process.stderr.write(d));
  c.on('close', code => done({ code, text: out.join('') }));
});
// The two helpers' own output goes to the console only if one fails, so a helper that can't start is never missed.
const helper = (file, name) => {
  const c = spawn(process.execPath, [path.join(HERE, file)], { env: ENV }), out = [];
  c.stdout.on('data', d => out.push(String(d))); c.stderr.on('data', d => out.push(String(d)));
  c.on('exit', code => { if (!stopping) { helperDied.push(name); console.log(`\n!!!! ${name} (${file}) stopped (exit ${code}):\n` + out.join('').split('\n').filter(l => !/ExperimentalWarning|trace-warnings/.test(l)).join('\n').slice(-2000)); } });
  return c;
};
let stopping = false;
const helperDied = [];
const up = (url, ms) => new Promise(done => { const t = Date.now(); const go = () => http.get(url, r => { r.resume(); done(true); }).on('error', () => Date.now() - t > ms ? done(false) : setTimeout(go, 200)); go(); });
server.on('error', e => { console.log(`TEST SCRIPT ERROR: can't serve the apps on port ${APP_PORT}: ${e.message} (APP_PORT moves it)`); process.exit(2); });
server.listen(APP_PORT, '127.0.0.1', async () => {
  console.log(`Event ${EV.EVENT} (${EV.INFO.name}). Apps on :${APP_PORT}, feeds on :${FEEDS_PORT}, Worker on :${WORKER_PORT}.`);
  const feeds = helper('feeds.js', 'the stand-in feeds');
  // The Worker itself, on this computer, with a made-up password (nothing here needs the real one).
  const wk = HAS_WORKER ? helper('worker-local.mjs', 'the local Worker') : null;
  if (!HAS_WORKER) console.log('Node ' + process.versions.node + ': the tests that run the Worker on this computer need Node 22.5 or later, so they are left out.');
  const found = [];
  if (!await up(`http://127.0.0.1:${FEEDS_PORT}/ok/init.txt`, 15000)) found.push(`the stand-in feeds (feeds.js) didn't start on :${FEEDS_PORT}`);
  if (wk && !await up(`http://127.0.0.1:${WORKER_PORT}/live`, 15000)) found.push(`the local Worker (worker-local.mjs) didn't start on :${WORKER_PORT}`);
  for (const [file, ...args] of TESTS) {
    console.log(`\n######## ${file} ${args.join(' ')}`);
    // The demo stands in for the Worker in live.js demo: an event without demo runners has nothing to test there.
    if (file === 'live.js' && args[0] === 'demo' && !EV.hasDemo) { console.log(`  (skipped: ${EV.EVENT} has no demo runners, events/${EV.EVENT}/demo-runners.js)`); continue; }
    const r = await run(file, args);
    if (r.code === 2) found.push(`${file} ${args.join(' ')}: the test script itself failed (see above)`);
    r.text.split('\n').filter(l => l.startsWith('- ')).forEach(l => found.push(`${file} ${args.join(' ')} ${l}`));
    r.text.split('\n').filter(l => l.startsWith('  FAIL ') && file === 'worker-test.mjs').forEach(l => found.push(`${file} - ${l.trim()}`));
  }
  helperDied.forEach(n => found.push(n + ' stopped during the run (see above)'));
  stopping = true; feeds.kill(); if (wk) wk.kill(); server.close();
  console.log(`\n================ ${EV.EVENT}: ${found.length ? found.length + ' problem(s) found' : 'No problems found'} ================`);
  [...new Set(found)].forEach(l => console.log(l.slice(0, 700)));
  process.exit(found.length ? 1 : 0);
});
