#!/usr/bin/env node
// Next year's splits from this year's chip times: for every race, how the field actually shared out its time between
// the timing points, so the apps know when each runner is due at their next timing point (js/tracking.js) and the
// race sheet's times follow how people really ran (js/races.js).
//
// Usage, after the race (tools/SINGLETRACK_WORKER.md, "After an event"):
//   MEDPLAN_PASSWORD='the event's staff password' node tools/archive_race.mjs --event buller-2026 --now
//   node tools/fit_splits.mjs --event buller-2026 --to buller-2027
//
//   --event <id>    the event that was run (its pack in events/<id>/ places the timing points on each course)
//   --year 2026     the race year (default: the event's, from events/events.js)
//   --race <file>   the tidy file from archive_race.mjs (default: out/history/<id>/<year>/race-<year>.json)
//   --list <file>   or the timing team's final RaceResult list (JSON) instead, if the archive missed the race
//   --to <id>       next year's event pack: writes events/<to>/splits.js. Without it the file goes to
//                   out/history/<id>/<year>/splits.js, to copy into next year's pack once it's made.
//
// For each race and timing point: the share of a finisher's time used to get there, fitted as a + b × finish hours
// (least squares over the finishers read there), so faster and slower runners each get their own shape. A point with
// fewer than 5 finishers read there takes the average share (b = 0); a race with fewer than 5 finishers isn't fitted.
// The fit is checked against the even spread by km it replaces: the median error when each finisher's arrival at
// each point is worked out from their finish time.
//
// Only the fitted figures go into the app: no names, bibs or times of any runner. The input files stay in out/.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf('--' + k); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };
const EVENT = opt('event'), TO = opt('to');
if (!EVENT) { console.error('Usage: node tools/fit_splits.mjs --event <id> [--to <next year\'s id>] [--year 2026] [--race file | --list file]'); process.exit(1); }

function load(id, files) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of files) { const p = join(root, 'events', id, f); if (existsSync(p)) vm.runInContext(readFileSync(p, 'utf8'), ctx); }
  return ctx.window;
}
const EV = load('', ['events.js']).ST_EVENTS || [], ev = EV.find(e => e.id === EVENT);
if (!ev) { console.error(`No event ${EVENT} in events/events.js`); process.exit(1); }
const year = opt('year') || (ev.from || '').slice(0, 4);
const W = load(EVENT, ['config.js', 'races.js']), C = W.GPT100_CONFIG || {}, T = C.tracking || {}, R = W.GPT_RACES;
if (!R || !R.stages) { console.error(`events/${EVENT}/races.js has no races`); process.exit(1); }
const OUT = join(root, 'out', 'history', EVENT, year);

// ---------- names (as js/timing.js reads them) ----------
const unsquash = s => String(s || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
const norm = s => unsquash(s).toLowerCase().replace(/\bmount\b/g, 'mt').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['aid', 'station', 'water', 'point', 'checkpoint', 'tp', 'timing', 'the', 'of', 'at', 'in', 'out', 'arrive', 'arrival', 'depart', 'departure', 'split', 'and', 'tod']);
const toks = s => norm(s).split(' ').filter(w => w && !STOP.has(w));
function score(a, b) {
  const ta = toks(a), tb = toks(b);
  if (!ta.length || !tb.length) return 0;
  const inter = ta.filter(w => tb.includes(w)).length, jac = inter / new Set(ta.concat(tb)).size;
  const sa = ta.join(''), sb = tb.join(''), short = Math.min(sa.length, sb.length), long = Math.max(sa.length, sb.length);
  return Math.max(jac, short >= 3 && (sa.includes(sb) || sb.includes(sa)) ? 0.6 + 0.4 * short / long : 0);
}

// ---------- contests to races ----------
const single = (R.races || []).filter(r => r.stages.length === 1);
function stageOf(contest) {
  const raw = String(contest || '').trim(), O = T.chipContests || {}, o = O[raw] != null ? O[raw] : O[raw.toLowerCase()];
  const s = String(o != null ? o : raw).toLowerCase().replace(/(\d)(?=[a-z])/g, '$1 ').replace(/[^a-z0-9]+/g, ' ').trim();
  if (/^(none|skip|ignore)$/.test(s)) return null;
  const ids = Object.keys(R.stages);
  if (R.stages[s]) return s;
  for (const re of [/\b(\d{1,3}) ?(?:k|km)\b/, /\b(\d{1,3})\b/]) { const m = s.match(re); if (m) { const id = ids.find(id => parseInt(id, 10) === +m[1]); if (id) return id; } }
  // A word only one race's name has ("Twilight", "SkyMarathon"), not one they all share ("SkyRun").
  const words = r => toks(r.label).filter(w => !/^\d/.test(w) && w.length > 3);
  for (const r of single) if (words(r).filter(w => single.filter(x => words(x).includes(w)).length === 1).some(w => s.replace(/ /g, '').includes(w))) return r.stages[0];
  return null;
}

// ---------- timing columns to points on a race's course ----------
const NOT_POINT = /^(place|rank|pos(ition)?|status|bib|no|number|name|first ?name|last ?name|surname|contest|race|category|cat|gender|sex|age|age ?group|agegroup|club|team|nation|country|time|diff|gap|id|pid|#?\d*_.*|.*place)$/i;
function pointOf(col, stageId) {
  const P = R.stages[stageId].points, n = norm(col);
  const over = Object.entries(T.chipPoints || {}).find(([k]) => norm(k) === n);
  if (over) {
    const o = over[1], k = o.km && typeof o.km === 'object' ? o.km[stageId] : o.course && o.course !== stageId ? null : o.km;
    if (k == null) return { skip: true };
    const near = P.filter(p => Math.abs(p.gk - k) < 0.1).sort((a, b) => Math.abs(a.gk - k) - Math.abs(b.gk - k))[0];
    return { gk: +k, name: near ? near.name : (o.name || col) };
  }
  if (/^(start|starttime|start time)$/.test(n)) return { gk: P[0].gk, name: P[0].name, start: true };
  if (/^finish/.test(n)) return { gk: P[P.length - 1].gk, name: P[P.length - 1].name, finish: true };
  let best = null;
  for (const p of P) { const s = score(col, p.name); if (s >= 0.6 && (!best || s > best.s)) best = { p, s }; }
  return best ? { gk: best.p.gk, name: best.p.name } : null;
}

// ---------- the runners: each one's race, status and seconds after their start at each column ----------
const daySecs = v => { const m = String(v || '').trim().match(/^(?:(\d+):)?(\d{1,3}):(\d\d):(\d\d(?:\.\d+)?)$/); return m ? (+m[1] || 0) * 86400 + +m[2] * 3600 + +m[3] * 60 + +m[4] : null; };
function fromList(file) {
  let j = JSON.parse(readFileSync(file, 'utf8')), rows = Array.isArray(j) ? j : (j.data || j.rows || []);
  if (!Array.isArray(rows)) rows = Object.values(rows).flat();
  return rows.filter(r => r && typeof r === 'object' && !Array.isArray(r)).map(row => {
    const get = re => { const k = Object.keys(row).find(k => re.test(k.trim())); return k == null ? '' : String(row[k] == null ? '' : row[k]).trim(); };
    const cols = Object.keys(row).filter(k => !NOT_POINT.test(k.trim()));
    let start = null, prev = null, add = 0; const secs = {};
    for (const c of cols) {
      const raw = String(row[c] == null ? '' : row[c]).trim();
      let s = daySecs(raw); if (s == null) continue;
      if (!/^\d+:\d+:\d+:/.test(raw) && prev != null && s + add < prev - 12 * 3600) add += 86400;
      s += add; prev = s; if (/^start/i.test(c.trim())) start = s; secs[c] = s;
    }
    const place = get(/^place$/i);
    return { contest: get(/^(contest|race)$/i), status: get(/^status$/i) || (/^(dnf|dns|dsq|otl|dq)$/i.test(place) ? place : ''),
      splits: start == null ? {} : Object.fromEntries(Object.entries(secs).map(([k, v]) => [k, { secs: Math.round(v - start) }])) };
  });
}
const listFile = opt('list'), raceFile = opt('race') || join(OUT, `race-${year}.json`);
let runners;
if (listFile) runners = fromList(listFile);
else if (existsSync(raceFile)) runners = JSON.parse(readFileSync(raceFile, 'utf8')).timing.runners;
else { console.error(`No ${relative(root, raceFile)}: download the archive first (node tools/archive_race.mjs --event ${EVENT}), or give --list with the final timing list.`); process.exit(1); }

// ---------- fit ----------
const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
const out = {}, unmatched = new Set(), badContest = new Map(), report = [];
for (const stageId of Object.keys(R.stages)) {
  const P = R.stages[stageId].points, total = P[P.length - 1].gk;
  const mine = runners.filter(r => stageOf(r.contest) === stageId);
  const fin = [];
  for (const r of mine) {
    if (/^(dnf|dns|dsq|dq|otl)$/i.test(String(r.status || '').trim())) continue;
    const pts = [];
    let finish = null;
    for (const [col, v] of Object.entries(r.splits || {})) {
      if (v == null || v.secs == null) continue;
      const p = pointOf(col, stageId);
      if (!p) { unmatched.add(col); continue; }
      if (p.skip || p.start) continue;
      if (p.finish) finish = v.secs; else pts.push({ ...p, secs: v.secs });
    }
    if (finish > 0) fin.push({ h: finish / 3600, pts: pts.filter(p => p.secs > 0 && p.secs < finish) });
  }
  if (fin.length < 5) { report.push(`${stageId}: ${fin.length} finishers with a start and finish time, not fitted (needs 5)`); continue; }
  const byPt = new Map();
  for (const f of fin) for (const p of f.pts) { const k = p.name + '|' + p.gk; if (!byPt.has(k)) byPt.set(k, { name: p.name, gk: p.gk, xs: [] }); byPt.get(k).xs.push([f.h, p.secs / 3600 / f.h]); }
  const points = {};
  for (const q of [...byPt.values()].sort((a, b) => a.gk - b.gk)) {
    const n = q.xs.length, mx = q.xs.reduce((s, x) => s + x[0], 0) / n, my = q.xs.reduce((s, x) => s + x[1], 0) / n;
    const vx = q.xs.reduce((s, x) => s + (x[0] - mx) ** 2, 0);
    let b = n >= 5 && vx > 1e-6 ? q.xs.reduce((s, x) => s + (x[0] - mx) * (x[1] - my), 0) / vx : 0, a = my - b * mx;
    let name = q.name; for (let i = 2; points[name]; i++) name = q.name + ' (' + i + ')';
    points[name] = { a: +a.toFixed(5), b: +b.toFixed(6), gk: +(+q.gk).toFixed(3), n };
  }
  // The check: each finisher's arrival at each point from their finish time, fitted against the even spread by km.
  const errFit = [], errEven = [];
  for (const f of fin) for (const p of f.pts) {
    const q = Object.values(points).find(x => Math.abs(x.gk - p.gk) < 1e-3);
    if (!q) continue;
    errFit.push(Math.abs((q.a + q.b * f.h) * f.h * 60 - p.secs / 60));
    errEven.push(Math.abs((p.gk - P[0].gk) / ((total - P[0].gk) || 1) * f.h * 60 - p.secs / 60));
  }
  if (!Object.keys(points).length) { report.push(`${stageId}: ${fin.length} finishers, but no timing point between the start and finish, so nothing to fit`); continue; }
  out[stageId] = { source: `${ev.name} ${year} chip times (${C.tracking && C.tracking.credit || 'timing team'})`, finishers: fin.length, points };
  report.push(`${stageId}: ${fin.length} finishers, ${Object.keys(points).length} timing points. Median error at a timing point from the finish time: fitted ${(median(errFit) ?? 0).toFixed(1)} min, even spread by km ${(median(errEven) ?? 0).toFixed(1)} min.`);
  for (const [k, q] of Object.entries(points)) report.push(`    ${k.padEnd(40)} km ${String(q.gk).padStart(7)}  share ${(q.a + q.b * median(fin.map(f => f.h))).toFixed(3)} for a median finisher  (${q.n} read)`);
}
for (const r of runners) if (!stageOf(r.contest)) badContest.set(r.contest || '(blank)', (badContest.get(r.contest || '(blank)') || 0) + 1);
console.log(report.join('\n'));
if (unmatched.size) console.log(`\nTiming columns not placed on a course (add them to tracking.chipPoints in events/${EVENT}/config.js and run again): ${[...unmatched].join(', ')}`);
if (badContest.size) console.log(`Contests not matched to a race (tracking.chipContests): ${[...badContest].map(([k, n]) => `"${k}" (${n})`).join(', ')}`);
if (!Object.keys(out).length) { console.log('\nNothing fitted, no file written.'); process.exit(1); }

// ---------- next year's pack ----------
// A point whose name next year's races.js doesn't have, or has at another km, is listed: js/races.js matches by name,
// js/tracking.js by km, so a changed course needs a look (or the fit run again against a pack with the new course).
if (TO) {
  const N = load(TO, ['races.js']).GPT_RACES;
  if (!N || !N.stages) console.log(`\nevents/${TO}/races.js not made yet: the splits are written, check them once it is.`);
  else for (const [sid, f] of Object.entries(out)) {
    const S = N.stages[sid];
    if (!S) { console.log(`\nNext year has no race ${sid}: its splits are written but won't be used.`); continue; }
    for (const [name, q] of Object.entries(f.points)) {
      const p = S.points.find(p => p.name.toLowerCase().trim() === name.toLowerCase().trim());
      if (!p) console.log(`  ${sid}: "${name}" isn't a point in next year's races.js (the race sheet places it by km only)`);
      else if (Math.abs((p.gk ?? p.km) - q.gk) > 0.3) console.log(`  ${sid}: "${name}" is at km ${q.gk} this year and ${p.gk ?? p.km} next year: check the course hasn't changed`);
    }
  }
}
const dest = TO ? join(root, 'events', TO, 'splits.js') : join(OUT, 'splits.js');
mkdirSync(dirname(dest), { recursive: true });
writeFileSync(dest, `// ${ev.name}: splits fitted to the ${year} finishers' chip times (tools/fit_splits.mjs --event ${EVENT}). For each race
// and timing point: the share of a runner's finish time used to get there, a + b × finish hours, its course km (gk) and
// how many finishers were read there (n). js/races.js reads it by race, js/tracking.js by the timing feed's race.
window.GPT_SPLITS = ${JSON.stringify(out)};
`);
console.log(`\nWrote ${relative(root, dest)}${TO ? '' : ' (copy it into next year\'s event pack, events/<id>/splits.js)'}.`);
