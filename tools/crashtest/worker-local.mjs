#!/usr/bin/env node
// The Worker (tools/refresh-worker.js) on this computer, for rehearsals and the crash tests: the same code Cloudflare
// runs, with a local database standing in for D1. Nothing here reaches GitHub, the phone alert service or the real feeds.
//   EVENT=buffalo-2027 RC_PASSWORD='the medical password' node tools/crashtest/worker-local.mjs   (http://127.0.0.1:8787)
// Then open the staff app with ?event=buffalo-2027&rcapi=http://127.0.0.1:8787 (Control), or any app with
// ?event=buffalo-2027&api=http://127.0.0.1:8787.
// The Worker serves each event at /e/<event id>/..., with its database bound as DB_<EVENT ID> and its password as
// RC_PASSWORD_<EVENT ID>. Here the local database and RC_PASSWORD are bound for EVENT (default buffalo-2027), and any
// address that doesn't start with /e/ (or /__ below) is taken as that event's: /live is /e/<EVENT>/live, as the apps
// send it with ?api=. An event the Worker's own list doesn't name (Mt Buller, served by the separate runningwild-live
// Worker with the Worker's defaults) is added to it here with those defaults, so its apps can be rehearsed too.
// Race times: the event's race window (ARCHIVE_FROM / ARCHIVE_TO, when alerts are sent) is opened wide here, so a
// rehearsal on any day behaves as race day.
//   GET  /__cron        run the Worker's timer once (new chip reads become alerts)
//   GET  /__reset       forget the flood limits (a test sends more help requests than one phone may)
//   GET  /__wipe        empty the local database (worker-test.mjs starts with this)
//   POST /__pushsvc/x   a stand-in push service: what the Worker sends it is kept, GET /__pushlog shows it
// The timing list and GPS files come from tools/crashtest/feeds.js (port 8766) unless TIMING_URL / GPS_HOST say otherwise.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url)), PORT = +(process.env.WORKER_PORT || process.env.PORT || 8787);
const APP_PORT = +(process.env.APP_PORT || 8765);
const EVENT = process.env.EVENT || 'buffalo-2027', KEY = EVENT.replace(/-/g, '_').toUpperCase();
// The Worker's list of events (EVENTS) isn't exported, so it is loaded from a copy that also exports it: the code that
// runs is the Worker's own, unchanged.
const SRC = readFileSync(join(HERE, '../refresh-worker.js'), 'utf8') + '\nexport const __EVENTS = EVENTS;\n';
const TMP = mkdtempSync(join(tmpdir(), 'st-worker-'));
let loads = 0, stood = false;
async function load() {
  const f = join(TMP, 'worker-' + (++loads) + '.mjs'); writeFileSync(f, SRC);
  const m = await import(pathToFileURL(f).href);
  if (!m.__EVENTS[EVENT]) { m.__EVENTS[EVENT] = {}; stood = true; }
  Object.assign(m.__EVENTS[EVENT], { ARCHIVE_FROM: '2020-01-01T00:00:00+11:00', ARCHIVE_TO: '2100-01-01T00:00:00+11:00', SITE_CONFIG: 'http://127.0.0.1:1/none' });
  return m.default;
}
let worker = await load();
for (const s of ['exit', 'SIGINT', 'SIGTERM']) process.on(s, () => { try { rmSync(TMP, { recursive: true, force: true }); } catch (e) { } if (s !== 'exit') process.exit(0); });

// ---------- D1, near enough: prepare / bind / first / all / run / batch over SQLite ----------
const sql = new DatabaseSync(process.env.DB_FILE || ':memory:');
const val = v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v instanceof ArrayBuffer ? new Uint8Array(v) : v;
function stmt(q, args) {
  const exec = () => {
    const st = sql.prepare(q), a = (args || []).map(val);
    if (/^\s*(select|with|pragma)/i.test(q)) return { results: st.all(...a), meta: { changes: 0 } };
    const r = st.run(...a);
    return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  return { bind: (...a) => stmt(q, a), first: async () => exec().results[0] || null, all: async () => exec(), run: async () => exec(), _exec: exec };
}
const DB = { prepare: q => stmt(q, []), batch: async list => { sql.exec('BEGIN'); try { const out = list.map(s => s._exec()); sql.exec('COMMIT'); return out; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };

// ---------- nothing leaves this computer ----------
const realFetch = globalThis.fetch;
globalThis.fetch = (u, init) => {
  const host = new URL(typeof u === 'string' ? u : u.url).hostname;
  // (ALLOW_HOSTS=share.garmin.com,... lets named hosts through, to try a real feed.)
  if (!/^(127\.0\.0\.1|localhost)$/.test(host) && !(process.env.ALLOW_HOSTS || '').split(',').includes(host)) return Promise.resolve(new Response(JSON.stringify({ blocked: host, workflow_runs: [] }), { status: 503 }));
  const o = Object.assign({}, init); delete o.cf;
  return realFetch(u, o);
};
const FEEDS = (process.env.FEEDS || 'http://127.0.0.1:' + (process.env.FEEDS_PORT || 8766) + '/').replace(/\/?$/, '/');
const env = {
  ['DB_' + KEY]: DB, ['RC_PASSWORD_' + KEY]: process.env.RC_PASSWORD || 'local-test', GITHUB_TOKEN: process.env.GITHUB_TOKEN === undefined ? 'local' : process.env.GITHUB_TOKEN, GARMIN_PASSWORD: process.env.GARMIN_PASSWORD || '', GARMIN_DAYS: process.env.GARMIN_DAYS || '1',
  TIMING_URL: process.env.TIMING_URL || FEEDS + 'live/timing.json', GPS_HOST: process.env.GPS_HOST || FEEDS,
  ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN || `http://127.0.0.1:${APP_PORT},http://localhost:${APP_PORT}`,
  ARCHIVE_GPS: '',
  PUSH_TEST_HOST: '127.0.0.1:' + PORT
};
const pushed = [];
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks), waits = [], ctx = { waitUntil: p => waits.push(Promise.resolve(p).catch(() => { })) };
  const send = (status, headers, buf) => { res.writeHead(status, headers); res.end(buf); };
  try {
    if (req.url.startsWith('/__pushsvc/')) { pushed.push({ t: Date.now(), to: req.url.slice(11), auth: req.headers.authorization || '', ttl: req.headers.ttl || '' }); return send(req.url.includes('gone') ? 410 : 201, {}, ''); }
    if (req.url === '/__reset') { try { sql.exec('DELETE FROM rate'); } catch (e) { } return send(200, { 'Access-Control-Allow-Origin': '*' }, 'limits cleared'); }
    if (req.url === '/__wipe') {
      for (const t of sql.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) { try { sql.exec('DELETE FROM "' + t.name + '"'); } catch (e) { } }
      worker = await load(); // and what the Worker keeps in memory between requests
      return send(200, { 'Access-Control-Allow-Origin': '*' }, 'database emptied');
    }
    if (req.url === '/__pushlog') return send(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, JSON.stringify(pushed));
    if (req.url === '/__cron') { await worker.scheduled({ scheduledTime: Date.now(), cron: '* * * * *' }, env, ctx); await Promise.all(waits); return send(200, { 'Access-Control-Allow-Origin': '*' }, 'ran'); }
    // The apps (with ?api=) and the tests ask for /live, /rc/state...: the event's own addresses, /e/<EVENT>/...
    const path = req.url.startsWith('/e/') ? req.url : '/e/' + EVENT + (req.url.startsWith('/') ? '' : '/') + req.url;
    const url = 'http://127.0.0.1:' + PORT + path;
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    headers.set('CF-Connecting-IP', req.socket.remoteAddress || '127.0.0.1');
    const r = await worker.fetch(new Request(url, { method: req.method, headers, body: /^(GET|HEAD|OPTIONS)$/.test(req.method) ? undefined : body }), env, ctx);
    const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
    send(r.status, h, Buffer.from(await r.arrayBuffer()));
    await Promise.all(waits);
  } catch (e) { send(500, { 'Content-Type': 'text/plain' }, 'local worker: ' + (e && e.stack || e)); }
}).listen(PORT, '127.0.0.1', () => console.log('worker on ' + PORT + ' for ' + EVENT + (stood ? ' (not in the Worker\'s own list of events: added here with its defaults)' : '')));
