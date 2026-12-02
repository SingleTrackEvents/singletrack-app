// Crash test: no signal. Opens one app with signal so the build saves itself (the service worker), cuts the network,
// then opens and uses every app. Each must load, with its map library and fonts, and Find must still answer.
//   node tools/crashtest/offline.js
const { chromium, devices } = require('playwright');
const { BASE, EV, app } = require('./lib');   // EVENT picks the event (event.js)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const issues = [];
const note = (w, x) => { issues.push(w + ': ' + x); console.log('  !!', w, '::', String(x).slice(0, 500)); };
const quiet = x => /status of 401|ERR_INTERNET_DISCONNECTED|ERR_FAILED|ERR_ABORTED|Failed to load resource|ERR_CONNECTION|ERR_NAME_NOT_RESOLVED|ERR_TUNNEL/.test(x);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { serviceWorkers: 'allow', timezoneId: 'Australia/Melbourne', geolocation: EV.geo(EV.ON), permissions: ['geolocation'] }));
  await ctx.addInitScript(s => { try { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } catch (e) { } }, EV.SEEN);
  await ctx.route(/workers\.dev/, r => r.abort());
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' && !quiet(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
  const drain = w => errs.splice(0).forEach(e => note(w, e));
  await page.goto(app('staff-field.html'), { waitUntil: 'load' }); await sleep(9000);
  const s = await page.evaluate(async () => { const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).length; return { caches: out, controller: !!navigator.serviceWorker.controller }; });
  console.log('saved:', JSON.stringify(s));
  if (!Object.keys(s.caches).some(k => /^st-v\d+$/.test(k) && s.caches[k] > 50)) note('install', 'the build did not save itself: ' + JSON.stringify(s));
  // The event's own files (events/<id>/): without them no page works for this event with no signal.
  const pack = await page.evaluate(async ev => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).filter(r => r.url.includes('/events/' + ev + '/') && /\.js(\?|$)/.test(r.url)).length; return n; }, EV.EVENT);
  console.log('event pack files saved:', pack);
  if (!pack) note('install', `the first visit with signal did not save the event pack (events/${EV.EVENT}/), so every page for this event breaks with no signal`);
  drain('install');
  await ctx.setOffline(true);
  const KM = String(EV.r1(EV.TOTAL * 0.53));
  for (const path of ['staff-hq.html', 'staff-map.html', 'staff-field.html', 'runner.html', 'staff-admin.html', '', 'runner.html?demo=1', 'staff-field.html?demo=1', 'staff-hq.html?demo=1#bib=' + EV.BIB]) {
    const w = `offline ${path || '/'}`;
    await page.goto(BASE + EV.url(path), { waitUntil: 'load', timeout: 30000 }).catch(e => note(w, 'did not load: ' + e.message.slice(0, 120)));
    await sleep(2500);
    const st = await page.evaluate(() => ({ L: !!window.L, G: !!window.GPT, body: document.body.innerText.length, course: document.querySelectorAll('.leaflet-overlay-pane path, .leaflet-overlay-pane canvas').length, text: document.fonts.check('600 14px Montserrat') })).catch(e => ({ err: e.message }));
    console.log(`  ${path || '/'}: ${JSON.stringify(st)}`);
    // (The map page on a phone is nearly all map, about 90 characters of text even with signal: there the course on the map counts.)
    const thin = /^staff-map/.test(path) ? !st.course : st.body < 100;
    if (st.err || !st.L || (!/admin/.test(path) && !st.G) || thin) note(w, 'broken with no signal: ' + JSON.stringify(st));
    if (!st.text) note(w, 'the text font is missing with no signal');
    const tabs = await page.evaluate(() => document.querySelectorAll('.rn-nav button, .tab-btn[data-tab]').length).catch(() => 0);
    for (let i = 0; i < tabs; i++) { await page.evaluate(i => { const b = document.querySelectorAll('.rn-nav button, .tab-btn[data-tab]')[i]; if (b) b.click(); }, i); await sleep(350); }
    if (/^staff-hq/.test(path)) { await page.evaluate(() => document.querySelector('.tab-btn[data-tab="find"]').click()); await page.fill('#q', KM); await page.evaluate(() => document.getElementById('findForm').requestSubmit()); await sleep(1200); const r = await page.evaluate(() => document.getElementById('result').innerText.slice(0, 60)); if (!r.includes(KM)) note(w, 'Find gave: ' + r); }
    if (/^(staff-field|runner)/.test(path)) { await page.evaluate(() => { const b = document.querySelector('.rn-nav button[data-tab="map"]'); if (b) b.click(); }); await sleep(300); await page.evaluate(() => { const l = document.querySelector('.rn-locbtn'); if (l) l.click(); }); await sleep(2500); }
    drain(w);
  }
  await b.close();
  console.log('\n==== ' + issues.length + ' issue(s) ====');
  issues.forEach(i => console.log('- ' + i.slice(0, 900)));
  process.exit(issues.length ? 1 : 0);
})().catch(e => { console.log('TEST SCRIPT ERROR', e); process.exit(2); });
