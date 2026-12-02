// The event the crash tests run against, and what they need from its event pack (events/<id>/): where on the course
// to stand, its races and checkpoints, its demo runners. Pick one with EVENT=<id> (default buffalo-2027):
//   EVENT=buller-2026 node tools/crashtest/run.js quick
// Every app address the tests open goes through url(), which adds ?event=<id>, so the apps never pick an event by date.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '../..');
const EVENT = process.env.EVENT || 'buffalo-2027';
const PACK = path.join(ROOT, 'events', EVENT);
const KEY = EVENT.replace(/-/g, '_').toUpperCase();   // as the Worker names its bindings: DB_<KEY>, RC_PASSWORD_<KEY>

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'events/events.js'), 'utf8'), ctx);
const INFO = (ctx.window.ST_EVENTS || []).find(e => e.id === EVENT);
if (!INFO || !fs.existsSync(PACK)) {
  console.log(`TEST SCRIPT ERROR: no event "${EVENT}" (events/events.js lists ${(ctx.window.ST_EVENTS || []).map(e => e.id).join(', ')})`);
  process.exit(2);
}
for (const f of ['course.js', 'courses.js', 'races.js', 'demo-runners.js', 'config.js']) {
  try { vm.runInNewContext(fs.readFileSync(path.join(PACK, f), 'utf8'), ctx); } catch (e) { }
}
const W = ctx.window, D = W.GPT100_DATA, ROUTE = D.route;   // [lat, lon, km, height]
const RACES = W.GPT_RACES || { stages: {}, races: [] }, DEMO = W.GPT100_DEMO || null, COURSES = W.GPT100_COURSES || [];
const has = m => !INFO.modules || INFO.modules.includes(m);

// The route point nearest a km of the main course.
const at = km => ROUTE.reduce((a, b) => Math.abs(b[2] - km) < Math.abs(a[2] - km) ? b : a);
const TOTAL = D.total_km || ROUTE[ROUTE.length - 1][2];
const r1 = x => Math.round(x * 10) / 10;

// The main course's stage (on the main course: no course, or '100'), and its aid stations and checkpoints.
const MAIN = Object.values(RACES.stages).find(s => (!s.course || s.course === '100') && s.points && s.points.some(p => p.km >= TOTAL - 1)) || Object.values(RACES.stages)[0];
const STOPS = (MAIN ? MAIN.points : []).filter(p => /aid|checkpoint|water/.test(p.kind) && !/\(/.test(p.name));
// A stop near the middle of the main course ("Halls Gap" in the GPT100 tests), and an early one ("Copper Mine").
// Stops the course passes once are preferred (an out and back passes the same place twice, at two kms).
const base = n => n.replace(/\s*\(.*$/, '');
const KMS_AT = name => (MAIN ? MAIN.points : []).filter(p => base(p.name) === base(name)).map(p => p.km);
const once = STOPS.filter(p => KMS_AT(p.name).length === 1), POOL = once.length >= 2 ? once : STOPS;
const near = km => POOL.reduce((a, b) => !a || Math.abs(b.km - km) < Math.abs(a.km - km) ? b : a, null);
const MID_STOP = near(TOTAL * 0.45) || { name: 'Halfway', km: TOTAL / 2 };
const EARLY_STOP = STOPS.find(p => base(p.name) !== base(MID_STOP.name) && p.km < MID_STOP.km) || POOL.find(p => p !== MID_STOP) || MID_STOP;
const pt = (km, accuracy) => { const p = at(km); return { latitude: p[0], longitude: p[1], accuracy: accuracy || 8, km: p[2] }; };
const geo = p => ({ latitude: p.latitude, longitude: p.longitude, accuracy: p.accuracy });
// Standing on the main course at that stop, and somewhere else on it (a field phone).
const ON = pt(MID_STOP.km), FIELD = pt(TOTAL * 0.2, 6);
// About 130 m off every course near ON (the off-course buzz in the runner app): the nearest point in some direction
// from ON that far from all the courses' lines.
const metres = (a, b, c, d) => Math.hypot((d - b) * Math.PI / 180 * Math.cos((a + c) / 360 * Math.PI), (c - a) * Math.PI / 180) * 6371e3;
const LINES = [ROUTE].concat(COURSES.filter(c => c.route).map(c => c.route));
const offBy = (la, lo) => Math.min(...LINES.map(r => r.reduce((m, p) => Math.min(m, metres(la, lo, p[0], p[1])), Infinity)));
const OFF_130 = (() => {
  for (let dist = 100; dist <= 400; dist += 10) for (let deg = 0; deg < 360; deg += 15) {
    const la = ON.latitude + dist * Math.cos(deg * Math.PI / 180) / 111320, lo = ON.longitude + dist * Math.sin(deg * Math.PI / 180) / (111320 * Math.cos(ON.latitude * Math.PI / 180));
    const off = offBy(la, lo);
    if (off >= 120 && off <= 160) return { latitude: la, longitude: lo, accuracy: 9, off: Math.round(off) };
  }
  return null;
})();
// Another course's first stop after the start ("on the 14k course").
const OTHER = COURSES.map(c => ({ c, s: (c.stops || []).find(s => s.kind !== 'start') })).find(x => x.s) || null;
// A timing column name as RaceResult squashes them: "Halls Gap" in → "HallsGapIn".
const squash = s => String(s).replace(/['’]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('');

// Contest names as the timing list writes them: the main race (the demo's feed name when there is one), a race on
// another course, and a multi-stage race if the event has one.
const races = RACES.races || [];
const mainRace = races.find(r => r.stages.length === 1 && MAIN && r.stages[0] === MAIN.id) || races[0] || { label: INFO.name, stages: [] };
const demoName = id => { const c = DEMO && Object.values(DEMO.contests || {}).find(c => c.stage === id); return c && c.feed; };
const CONTEST = (MAIN && demoName(MAIN.id)) || mainRace.label;
const otherRace = races.find(r => r.stages.length === 1 && r !== mainRace && r.course && r.course !== '100' && COURSES.some(c => c.id === r.course));
const CONTEST_OTHER = otherRace ? otherRace.label : CONTEST;
const multi = races.find(r => r.stages.length > 1);
const CONTEST_MULTI = multi ? multi.label : null;
// A race whose course doesn't pass the middle stop: a tracker left there is off that runner's course (the "stage
// runner at Halls Gap" of the November 2026 ghost runners).
const tracked = r => r.stages.length === 1 && RACES.stages[r.stages[0]] && (!r.course || r.course === '100' || COURSES.some(c => c.id === r.course));
const awayRace = races.find(r => tracked(r) && r !== mainRace && !RACES.stages[r.stages[0]].points.some(p => base(p.name) === base(MID_STOP.name)));
const CONTEST_AWAY = awayRace ? awayRace.label : null;
const kidsRace = races.find(r => /kid|family|fun|junior/i.test(r.label));
const CONTEST_KIDS = kidsRace ? kidsRace.label : 'Kids fun run';

// Timing columns as RaceResult names them: an early stop, the middle stop arrived and left.
const COL_EARLY = squash(base(EARLY_STOP.name)), COL_MID_IN = squash(base(MID_STOP.name)) + 'In', COL_MID_OUT = squash(base(MID_STOP.name)) + 'Out';
// The middle stop as the Worker's alerts say it ("Halls Gap, arrived 14:32").
const MID_RE = new RegExp(base(MID_STOP.name).replace(/['’]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).join(' '), 'i');
// The main race's start day, as the GPS provider's competitor lines carry it (20261106|080000).
const START = (MAIN && MAIN.points[0] && MAIN.points[0].first) || INFO.from + 'T07:00';
// A moment during the main race (4 hours in), for a test that has to be on race day: a GPS fix from before a runner's
// race day doesn't place them (js/tracking.js), so the stale trackers test sets the page's clock and the feed to this.
const RACE_NOW = Date.parse(START + ':00+11:00') + 4 * 3600e3;
const START_DAY = START.slice(0, 10).replace(/-/g, ''), START_HMS = START.slice(11, 16).replace(':', '') + '00';
// Bibs: a runner in the demo (the tests' "1010"), when the event has a demo.
const DEMO_BIBS = DEMO && DEMO.runners ? DEMO.runners.map(r => String(r.bib)) : [];
const BIB = DEMO_BIBS.includes('1010') ? '1010' : DEMO_BIBS[10] || DEMO_BIBS[0] || '1010';
const BIB2 = DEMO_BIBS.includes('1004') ? '1004' : DEMO_BIBS[4] || '1004';

// An app address for this event: ?event=<id> added to the query, before any #.
function url(p) {
  p = p || '';
  const h = p.indexOf('#'), hash = h >= 0 ? p.slice(h) : '', rest = h >= 0 ? p.slice(0, h) : p;
  const q = rest.indexOf('?'), file = q >= 0 ? rest.slice(0, q) : rest, query = q >= 0 ? rest.slice(q + 1) : '';
  return file + '?' + (query ? query + '&' : '') + 'event=' + encodeURIComponent(EVENT) + hash;
}

module.exports = {
  EVENT, KEY, INFO, PACK, has, DEMO, hasDemo: !!DEMO, ROUTE, TOTAL, at, url, geo, r1, squash,
  ON, FIELD, OTHER, OFF_130, MID_STOP, KMS_AT, EARLY_STOP, STOPS, MAIN,
  CONTEST, CONTEST_OTHER, CONTEST_MULTI, CONTEST_KIDS, CONTEST_AWAY, COL_EARLY, COL_MID_IN, COL_MID_OUT, MID_RE, START_DAY, START_HMS, RACE_NOW, BIB, BIB2, DEMO_BIBS,
  // The first-run screens' "seen" keys, as js/app.js, js/map.js, js/field.js and js/runner.js keep them.
  SEEN: { stIntroSafety: '1', stIntroMap: '1', stIntroField: '1', 'strn.introDone': 'true' }
};
