// The staff app's Stations tab: every aid station as Event HQ sees it (docs/SCOPE.md 4.6), from the Aid Station
// Managers' Station tab in the field app (js/station.js).
//   Requests   supplies asked for, oldest first, with On its way and Done (the station sees the answer).
//   Holds      call a hold at every station or chosen ones, see each station confirm, and release it.
//   Stations   each station's session now, its last report (stock, staff, crowding and note), and REPORT OVERDUE when
//              an open station hasn't reported for 2 hours or hasn't opened 15 minutes into its session.
//   Stocktake  each station's latest stocktake (Low and Out), and restock runs from the yard and where they're up to.
//   Sweeps     each sweep's last section clear (js/sweep.js), with who is still out ahead of it and anyone behind it.
//   Bib log    (events whose cover.js lists bib posts) runners logged by hand at each post, a bib search, and who
//              hasn't been logged since (logged on course, not yet at the last post, not withdrawn).
//   Withdrawals (events without the Medical tab) every withdrawal the stations log.
//   Traffic    each staffed traffic post (js/traffic.js): on shift now, and whether the sweeps are through it.
//   Codes      the code each Aid Station Manager signs in with (one per station, issued here), and the yard's.
// Unlocked with the staff password (the same as Control).
(function () {
  const $ = id => document.getElementById(id), box = $('stnHqBody');
  if (!box || !window.ST || !ST.has('aid')) return;
  // In the practice mode (js/demo.js) it talks to the practice stand-in, never the race's database.
  const DEMO = window.GPTDemo && GPTDemo.rcBase, C = window.GPT100_CONFIG || {}, W = C.weather || {}, BASE = (DEMO || W.refreshUrl || '').replace(/\/$/, ''), P = window.ST_COVER || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tf = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const hm = t => t ? tf.format(new Date(t)).replace(',', '') : '';
  const mel = s => s ? Date.parse(s + ':00+11:00') : null;
  const pw = () => DEMO ? 'practice' : window.MedPlan && window.MedPlan.pw && window.MedPlan.pw();
  const who = () => { try { return localStorage.getItem('st_rc_name') || ''; } catch (e) { return ''; } };
  // Runners through needs the race field sizes (stock.js field) or the timing feed; without either the column stays off.
  const TH = window.STThrough && ((window.ST_STOCK && window.ST_STOCK.field) || ST.has('timing')) ? window.STThrough : null, SK = window.ST_STOCK || null, NM = SK ? Object.fromEntries(SK.items.map(i => [i.id, i.name])) : {};
  const STATIONS = [...new Set((P.aid || []).map(s => s.name))];
  // Everywhere that signs in to the Station tab: the stations, any stocked place that isn't an aid station, and the yard.
  const BIBP = P.bibs || [], YARD = !!(SK && (SK.yard || !P.parts)), MED = ST.has('medical');
  const PLACES = [...new Set(STATIONS.concat(SK ? Object.keys(SK.stations) : [], BIBP))].concat(YARD ? ['Yard'] : []);
  // Everywhere a hold can be called: the aid stations and the bib log posts (checkpoints confirm holds too).
  const HOLDP = [...new Set(STATIONS.concat(BIBP))];
  const RUNS = { planned: 'Being packed', loaded: 'Loaded', onway: 'On the way', delivered: 'Delivered', received: 'Received' };
  const runState = r => { const s = rows.filter(x => x.kind === 'runstate' && x.run === r.id).sort((a, b) => b.t - a.t)[0]; return s ? s.state : 'planned'; };
  const lastStock = p => rows.filter(x => x.kind === 'stock' && x.post === p).sort((a, b) => b.t - a.t)[0];
  const lowOut = x => { if (!x) return ''; const o = Object.keys(x.levels).filter(k => x.levels[k] === 'out').map(k => NM[k] || k), l = Object.keys(x.levels).filter(k => x.levels[k] === 'low').map(k => NM[k] || k);
    return (o.length ? '<b class="care-hq-bad">Out: ' + esc(o.join(', ')) + '</b> ' : '') + (l.length ? 'Low: ' + esc(l.join(', ')) : '') + (!o.length && !l.length ? 'All good' : ''); };
  // The words the station picked for each question (js/station.js).
  const LVQ = { stock: { green: 'Good', amber: 'Getting low', red: 'Need help now' }, staff: { green: 'Enough', amber: 'Short', red: 'Need help now' }, crowd: { green: 'Quiet', amber: 'Busy', red: 'Too crowded' } };
  let pwChanged = false, loadedAt = 0, rows = [], codes = {}, shown = false, timer = null, err = '', holdPick = null, showCodes = false, since = 0, wds = [], bibQ = '', allOut = false;

  async function api(path, body) {
    const r = await fetch(BASE + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-RC-Password': pw() }, body: JSON.stringify(Object.assign({ who: who() }, body)) } : { headers: { 'X-RC-Password': pw() }, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    // The saved staff password no longer works (it was changed on the Worker): forget it, so Control asks again.
    if (r.status === 401 && !DEMO && window.MedPlan && MedPlan.lock) { pwChanged = true; MedPlan.lock(); throw new Error(''); }
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }
  async function load() {
    if (!BASE || !pw()) return render();
    // Only what's new or changed since the last look, merged in (the bib log makes the whole list big).
    try {
      const j = await api('/rc/stn' + (since ? '?since=' + since : '')), m = new Map(rows.map(x => [x.id, x]));
      (j.rows || []).forEach(x => m.set(x.id, x)); rows = [...m.values()]; codes = j.codes || {}; if (j.now) since = j.now - 120000; err = ''; loadedAt = Date.now();
      if (!MED && shown) { const c = await api('/rc/care'); wds = (c.care || []).filter(x => x.kind === 'wd'); }
    } catch (e) { err = e.message; }
    render(); reqAlert();
  }
  // ---------- a station's request, wherever HQ is looking ----------
  // A new request sounds HQ (a two-note chime, louder than the log's silence) and puts a bar across the top of every
  // tab with the station, what they asked for and the answer buttons, and a count on the Stations tab, until someone
  // answers it. Still waiting after 5 minutes, it chimes once more. The Stations tab is read every 30 seconds in the
  // background for this, once HQ is unlocked.
  const heard = new Map();
  let firstLook = true, bar = null;
  const waiting = () => rows.filter(x => x.kind === 'request' && (!x.state || x.state === 'sent')).sort((a, b) => a.t - b.t);
  function chime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ac = new AC();
      [[0, 660], [0.22, 990], [0.7, 660], [0.92, 990]].forEach(([t, f]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.3, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.2); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.22); });
      setTimeout(() => ac.close().catch(() => { }), 2000);
    } catch (e) { }
  }
  function reqAlert() {
    const W = waiting(), t = Date.now();
    let ring = false;
    W.forEach(r => {
      const h = heard.get(r.id);
      if (!h) { heard.set(r.id, { at: t, again: false }); if (!firstLook) ring = true; }
      else if (!h.again && t - h.at > 5 * 60000) { h.again = true; ring = true; }
    });
    firstLook = false;
    if (ring) chime();
    // The count on the Stations tab, and in the browser tab's title for a board in the background.
    const tb = document.querySelector('.tab-btn[data-tab="stations"]');
    if (tb) { let b = tb.querySelector('.tab-badge'); if (W.length && !b) { b = document.createElement('span'); b.className = 'tab-badge'; tb.appendChild(b); } if (b) { if (W.length) b.textContent = W.length; else b.remove(); } }
    document.title = document.title.replace(/^\(\d+\) /, ''); if (W.length) document.title = '(' + W.length + ') ' + document.title;
    const top = document.querySelector('header.top'); if (!top) return;
    if (!bar) { bar = document.createElement('div'); bar.id = 'stnReqBar'; bar.className = 'req-bar'; bar.setAttribute('role', 'alert'); top.after(bar); bar.addEventListener('click', onBar); }
    const h = W.map(r => `<div class="req-bar-i"><p><b>Request from ${esc(r.post)}</b> <span>${esc(hm(r.t).replace(/^\w+ /, ''))}${r.who ? ', ' + esc(r.who) : ''}</span><br><span class="req-what">${esc(r.items.join(', ') || 'Help')}${r.note ? ': ' + esc(r.note) : ''}</span></p>
      <button class="btn small" data-rq="${esc(r.id)}" data-s="onway" type="button">On its way</button><button class="btn small" data-rq="${esc(r.id)}" data-s="done" type="button">Done</button></div>`).join('') +
      (W.length && !shown ? '<button class="btn small req-bar-go" data-go="1" type="button">Open Stations</button>' : '');
    if (bar.dataset.h !== h) { bar.dataset.h = h; bar.innerHTML = h; }
    bar.hidden = !W.length;
  }
  async function onBar(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) { const tb = document.querySelector('.tab-btn[data-tab="stations"]'); if (tb) tb.click(); return; }
    b.disabled = true;
    try { await api('/rc/stn', { request: b.dataset.rq, state: b.dataset.s }); await load(); } catch (x) { err = x.message; b.disabled = false; render(); }
  }
  setTimeout(() => { if (BASE && pw()) load(); }, 3000);
  setInterval(() => { if (!shown && BASE && pw()) load(); }, 30000);
  // One station now: its session, last report and whether a report is overdue. Shared with the Risk tab.
  function status(post, R, t) {
    t = t || (window.GPT && GPT.now ? GPT.now() : Date.now()); R = R || rows;
    const ses = (P.aid || []).filter(s => s.name === post).map(s => ({ a: mel(s.from), z: mel(s.to) }));
    const now = ses.find(s => s.a <= t && t < s.z), next = ses.find(s => s.a > t);
    const reps = R.filter(x => x.kind === 'report' && x.post === post).sort((a, b) => b.t - a.t), last = reps[0];
    const open = last && last.type !== 'close';
    const overdue = (open && t - last.t > 2 * 3600e3) || (now && !open && t - now.a > 15 * 60000 && (!last || last.t < now.a));
    return { post, now, next, last, open, overdue };
  }
  const activeHolds = () => {
    const H = rows.filter(x => x.kind === 'hold'), rel = new Set(rows.filter(x => x.kind === 'release').map(x => x.hold)), by = new Map();
    H.filter(h => !rel.has(h.hold)).forEach(h => { const g = by.get(h.hold) || { hold: h.hold, text: h.text, t: h.t, who: h.who, posts: h.posts || [h.post] }; by.set(h.hold, g); });
    return [...by.values()].map(g => { const ps = g.posts.includes('*') ? HOLDP : g.posts; return Object.assign(g, { list: ps.map(p => ({ p, ack: rows.find(x => x.kind === 'holdack' && x.hold === g.hold && x.post === p) })) }); });
  };
  function render() {
    if (!shown) return;
    if (!BASE) { box.innerHTML = '<div class="rc-msg"><h2>Stations</h2><p>Needs the SingleTrack Worker (tools/SINGLETRACK_WORKER.md).</p></div>'; return; }
    if (!pw()) { box.innerHTML = `<div class="rc-msg"><h2>Stations</h2><p>${pwChanged ? 'The staff password has changed. Unlock again on the Control tab with the new one.' : 'Unlock ' + esc(ST.hq) + ' on the Control tab with the staff password first.'}</p></div>`; return; }
    pwChanged = false;
    const reqs = rows.filter(x => x.kind === 'request' && x.state !== 'done').sort((a, b) => a.t - b.t), H = activeHolds(), st = STATIONS.map(p => status(p));
    const hand = p => rows.filter(x => x.kind === 'handover' && x.post === p).sort((a, b) => b.t - a.t)[0];
    box.innerHTML = `<div class="sh">
      <div class="care-hq-head"><h2>Stations</h2><span class="care-hq-err">${esc(err)}</span>${loadedAt ? `<span class="muted sh-upd${Date.now() - loadedAt > 60000 ? ' care-hq-bad' : ''}">Updated ${esc(hm(loadedAt).replace(/^\w+ /, ''))}</span>` : ''}<button class="btn small" id="shHold" type="button">Call a hold</button><button class="btn small" id="shRef" type="button">Refresh</button></div>
      ${holdPick ? `<div class="sh-holdform"><p><b>Hold runners at:</b></p><label><input type="checkbox" data-hp="*"${holdPick.posts.includes('*') ? ' checked' : ''}> Everywhere</label> ${HOLDP.map(p => `<label><input type="checkbox" data-hp="${esc(p)}"${holdPick.posts.includes(p) ? ' checked' : ''}> ${esc(p)}</label>`).join(' ')}
        <input id="shHoldText" class="rk-in" maxlength="300" value="${esc(holdPick.text)}"><div class="rk-btns"><button class="btn primary" id="shHoldGo" type="button">Call the hold</button><button class="btn" id="shHoldX" type="button">Cancel</button></div><p class="muted">Only the Event Manager holds or stops the event. Each station's phone buzzes and they confirm they're holding.</p></div>` : ''}
      ${H.map(h => `<div class="sh-hold"><b>HOLD</b> since ${esc(hm(h.t))}${h.who ? ' (' + esc(h.who) + ')' : ''}: ${esc(h.text)}<ul>${h.list.map(x => `<li class="${x.ack ? 'ok' : 'wait'}">${esc(x.p)}: ${x.ack ? 'holding, confirmed ' + esc(hm(x.ack.t)) : 'not confirmed yet'}</li>`).join('')}</ul><button class="btn small" data-rel="${esc(h.hold)}" type="button">Release the hold</button></div>`).join('')}
      <section class="rk-box"><h3>Requests${reqs.length ? ' (' + reqs.length + ')' : ''}</h3>${reqs.length ? `<ul class="rk-list">${reqs.map(r => `<li><b>${esc(r.post)}</b>: ${esc(r.items.join(', ') || 'request')}${r.note ? ' (' + esc(r.note) + ')' : ''}<small>Asked ${esc(hm(r.t))}${r.who ? ' by ' + esc(r.who) : ''}${r.state === 'onway' ? ' · on its way since ' + esc(hm(r.st_t)) : ''}</small>
        ${r.state !== 'onway' ? `<button class="btn small" data-req="${esc(r.id)}" data-s="onway" type="button">On its way</button>` : ''}<button class="btn small" data-req="${esc(r.id)}" data-s="done" type="button">Done</button></li>`).join('')}</ul>` : '<p class="muted">Nothing waiting.</p>'}</section>
      <table class="care-hq-t sh-t"><thead><tr><th>Station</th><th>Session</th><th>Last report</th><th>Food and drink</th><th>Helpers</th><th>How busy</th>${TH ? '<th>Runners through</th>' : ''}${SK ? '<th>Stocktake</th>' : ''}</tr></thead><tbody>
      ${st.map(s => `<tr class="${s.overdue ? 'late' : ''}"><td><b>${esc(s.post)}</b>${s.overdue ? '<small class="care-hq-bad">Report overdue</small>' : ''}${hand(s.post) ? `<small title="${esc(hand(s.post).note)}">Handover ${esc(hm(hand(s.post).t))}</small>` : ''}</td>
        <td>${s.now ? esc(hm(s.now.a)) + ' to ' + esc(hm(s.now.z)) : s.next ? 'Next ' + esc(hm(s.next.a)) : 'Done'}</td>
        <td>${s.last ? esc(hm(s.last.t)) + (s.last.type === 'open' ? ' (opened)' : s.last.type === 'close' ? ' (closed)' : '') + (s.last.note ? '<small>' + esc(s.last.note) + '</small>' : '') : '<span class="muted">None</span>'}</td>
        ${['stock', 'staff', 'crowd'].map(k => `<td>${s.last ? `<span class="sh-lv ${s.last[k]}">${LVQ[k][s.last[k]] || ''}</span>` : ''}</td>`).join('')}${TH ? `<td>${(t => t ? TH.pc(t.pct) + '<small>' + t.through + ' of ' + (t.estimate ? 'about ' : '') + t.total + (t.estimate ? ' (estimate)' : '') + '</small>' : '')(TH.station(s.post))}</td>` : ''}${SK ? `<td>${lastStock(s.post) ? esc(hm(lastStock(s.post).t)) + '<small>' + lowOut(lastStock(s.post)) + '</small>' : '<span class="muted">None</span>'}</td>` : ''}</tr>`).join('')}</tbody></table>
      ${stockGrid()}
      ${YARD ? (() => { const R = rows.filter(x => x.kind === 'run').sort((a, b) => b.t - a.t), live = R.filter(r => !['delivered', 'received'].includes(runState(r))), y = rows.filter(x => x.kind === 'stock' && x.post === 'Yard').sort((a, b) => b.t - a.t);
        return `<section class="rk-box"><h3>Restock runs${live.length ? ' (' + live.length + ' out)' : ''}</h3><p class="muted">The yard builds and sends these from the field app's Station tab (Yard sign-in).</p>${R.length ? `<ul class="rk-list">${R.slice(0, 12).map(r => `<li><b>${esc(r.post)}</b>: ${esc(r.items.map(x => (x.qty ? x.qty + ' ' : '') + x.name).join(', '))}<small>${esc(RUNS[runState(r)])}${r.driver ? ' · ' + esc(r.driver) : ''}${r.vehicle ? ' (' + esc(r.vehicle) + ')' : ''}${r.eta ? ' · due ' + esc(hm(r.eta)) : ''} · sent ${esc(hm(r.t))}</small></li>`).join('')}</ul>` : '<p class="muted">No runs yet.</p>'}
          ${y.length ? `<p class="muted">Yard stocktake: ${[...new Set(y.map(x => x.loc))].map(l => { const x = y.find(z => z.loc === l); return '<b>' + esc(l || 'Yard') + '</b> ' + esc(hm(x.t)) + ' ' + lowOut(x); }).join(' · ')}</p>` : ''}</section>`; })() : ''}
      ${bibLog()}${MED ? '' : withdrawals()}
      ${sweeps()}${traffic()}
      <section class="rk-box"><h3>Station codes</h3><p class="muted">Each Aid Station Manager${BIBP.length ? ' and checkpoint bib logger' : ''} picks their place on the field app's Station tab and signs in with its code, and sees only that place. Give each only theirs.${YARD ? ' The Yard code is for the yard and logistics team: it sees every station\'s stock.' : ''}</p>
        ${showCodes ? `<table class="care-hq-t"><tbody>${PLACES.map(p => `<tr><td>${esc(p)}</td><td><b>${esc(codes[p] || 'not issued')}</b></td></tr>`).join('')}</tbody></table>` : ''}
        <button class="btn small" id="shShow" type="button">${showCodes ? 'Hide codes' : 'Show codes'}</button> <button class="btn small" id="shIssue" type="button">${PLACES.every(p => codes[p]) ? 'All codes issued' : Object.keys(codes).length ? 'Issue codes for new stations' : 'Issue station codes'}</button></section></div>`;
    bind();
  }
  // How much is at each station: every item on the pack lists down the side, each station across, from each
  // station's latest stocktake (the level they tapped, and their count where they gave one, against what was planned).
  const SLV = { plenty: 'Plenty', half: 'Half', low: 'Low', out: 'Out' }, STOCK_MS = ((SK && SK.everyMin) || 120) * 60000;
  function stockGrid() {
    if (!SK) return '';
    const ps = [...new Set(STATIONS.filter(p => SK.stations[p]).concat(Object.keys(SK.stations)))];
    if (!ps.length) return '';
    const t = window.GPT && GPT.now ? GPT.now() : Date.now(), X = ps.map(p => ({ p, x: lastStock(p), plan: SK.stations[p] || {}, s: status(p, rows, t) }));
    const items = SK.items.filter(i => X.some(c => c.plan[i.id] || (c.x && c.x.levels[i.id])));
    const head = c => `<th>${esc(c.p)}<small>${c.x ? 'Stocktake ' + esc(hm(c.x.t).replace(/^\w+ /, '')) + (c.x.who ? ' by ' + esc(c.x.who) : '') : 'No stocktake yet'}${c.s.open && (!c.x || t - c.x.t > STOCK_MS + 15 * 60000) ? ' · <b class="care-hq-bad">overdue</b>' : ''}</small></th>`;
    const cell = (c, i) => {
      const lv = c.x && c.x.levels[i.id], n = c.x && c.x.counts && c.x.counts[i.id], pl = c.plan[i.id];
      if (!lv && !pl) return '<td class="muted">Not sent</td>';
      return `<td>${lv ? `<span class="stk-lvl ${lv}">${SLV[lv] || esc(lv)}</span>` : '<span class="muted">Not counted</span>'}${n != null ? ` <b>${esc(n)} left</b>` : ''}${pl ? `<small>${n != null ? 'of ' : ''}${esc(pl)} sent</small>` : ''}</td>`;
    };
    return `<section class="rk-box"><h3>Stock at each station</h3><p class="muted">From each station's latest stocktake on the field app (every ${Math.round(STOCK_MS / 6e4 / 60 * 10) / 10} hours while open). The level they tapped, their count where they gave one, and how much was sent on the pack list.</p>
      <div class="stk-grid-wrap"><table class="care-hq-t sh-t stk-grid"><thead><tr><th>Item</th>${X.map(head).join('')}</tr></thead><tbody>
      ${items.map(i => `<tr><td><b>${esc(i.name)}</b><small>${esc(i.unit)}</small></td>${X.map(c => cell(c, i)).join('')}</tr>`).join('')}</tbody></table></div></section>`;
  }
  // The bib log: each post's count, a bib search, and the runners not logged since (oldest first).
  // An undo only counts at its own post.
  function bibs() { const gone = new Set(rows.filter(x => x.kind === 'bibx').map(x => x.post + '|' + x.of)); return rows.filter(x => x.kind === 'bib' && !gone.has(x.post + '|' + x.id)).sort((a, b) => a.t - b.t); }
  function bibLog() {
    if (!BIBP.length) return '';
    const nb = b => String(b).toUpperCase().replace(/^0+(?=.)/, '');
    const L = bibs(), last = new Map(), out = new Set(wds.map(x => nb(x.bib))), end = BIBP[BIBP.length - 1];
    L.forEach(x => last.set(nb(x.bib), x));
    const per = BIBP.map(p => { const r = L.filter(x => x.post === p); return { p, n: new Set(r.map(x => x.bib)).size, last: r[r.length - 1] }; });
    const notSince = [...last.values()].filter(x => x.post !== end && !out.has(nb(x.bib))).sort((a, b) => a.t - b.t);
    const qq = nb(bibQ.trim()), hits = qq ? L.filter(x => nb(x.bib) === qq) : [];
    const ago = t => { const m = Math.round(((window.GPT && GPT.now ? GPT.now() : Date.now()) - t) / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
    return `<section class="rk-box"><h3>Bib log</h3><p class="muted">Runners logged through by hand on the field app's Station tab.</p>
      <table class="care-hq-t sh-t"><thead><tr><th>Post</th><th>Runners</th><th>Last logged</th></tr></thead><tbody>${per.map(x => `<tr><td>${esc(x.p)}</td><td>${x.n}</td><td>${x.last ? esc(hm(x.last.t)) + ' (bib ' + esc(x.last.bib) + ')' : '<span class="muted">None yet</span>'}</td></tr>`).join('')}</tbody></table>
      <form id="shBibF" class="sh-bibf" autocomplete="off"><input id="shBib" class="rk-in" inputmode="numeric" maxlength="8" placeholder="Find a bib" value="${esc(bibQ)}"><button class="btn small" type="submit">Find</button></form>
      ${qq ? (hits.length ? `<p><b>Bib ${esc(qq)}</b>: ${hits.map(x => esc(x.post) + ' ' + esc(hm(x.t))).join(' → ')}${out.has(qq) ? ' · <b class="care-hq-bad">withdrawn</b>' : ''}</p>` : `<p class="muted">Bib ${esc(qq)} hasn't been logged anywhere yet.${out.has(qq) ? ' Withdrawn.' : ''}</p>`) : ''}
      <h3>Not home yet (${notSince.length})</h3><p class="muted">Logged on course but not yet at the ${esc(end.toLowerCase())}, and not withdrawn. Longest since logged first. A runner nobody has logged anywhere isn't here: check the start list.</p>
      ${notSince.length ? `<table class="care-hq-t sh-t"><thead><tr><th>Bib</th><th>Last logged at</th><th>When</th></tr></thead><tbody>${notSince.slice(0, allOut ? 1000 : 25).map(x => `<tr><td><b>${esc(x.bib)}</b></td><td>${esc(x.post)}</td><td>${esc(hm(x.t))}<small>${ago(x.t)} ago</small></td></tr>`).join('')}</tbody></table>${notSince.length > 25 ? `<button class="btn small" id="shAllOut" type="button">${allOut ? 'Show fewer' : 'Show all ' + notSince.length}</button>` : ''}` : '<p class="muted">Nobody.</p>'}</section>`;
  }
  function withdrawals() {
    const W = wds.slice().sort((a, b) => b.t - a.t);
    return `<section class="rk-box"><h3>Withdrawals${W.length ? ' (' + W.length + ')' : ''}</h3>${W.length ? `<ul class="rk-list">${W.map(x => `<li><b>Bib ${esc(x.bib)}</b>${x.reason ? ': ' + esc(x.reason) : ''}<small>${esc(x.post || 'On course')} · ${esc(hm(x.t))}${x.who ? ' · ' + esc(x.who) : ''}</small></li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}</section>`;
  }
  // Each sweep: where it's up to, and from the tracking who is still out ahead of it and who is behind it.
  function sweeps() {
    const SW = window.STSweep; if (!SW) return '';
    const P = SW.progress(rows.filter(x => x.kind === 'sweep').map(x => Object.assign({}, x, { race: x.post })));
    if (!P.length) return '<section class="rk-box"><h3>Sweeps</h3><p class="muted">No sweep has started yet. Sweep pairs sign in on the field app\'s Race tab with the team code and confirm each section clear.</p></section>';
    return `<section class="rk-box"><h3>Sweeps</h3><ul class="rk-list">${P.map(g => {
      const F = SW.field(g.race, g.done ? 1e9 : g.km), l = g.last;
      return `<li><b>${esc(g.sweep)}</b> (${esc(g.race)}): ${g.done ? 'finished, the course is swept' : l.step === 'start' ? 'started' : 'through ' + esc(l.point)} at ${esc(hm(l.t))}${l.who ? ' (' + esc(l.who) + ')' : ''}
        ${F ? `<small>${F.ahead.length} still out ahead${F.behind.length ? ' · <b class="care-hq-bad">behind the sweep: ' + F.behind.slice(0, 10).map(r => 'bib ' + esc(r.bib) + ' km ' + F.km(r).toFixed(1)).join(', ') + '</b>' : ''}</small>` : ''}</li>`; }).join('')}</ul></section>`;
  }
  function traffic() {
    const TF = window.GPTTraffic; if (!TF) return '';
    const sw = rows.filter(x => x.kind === 'sweep').map(x => Object.assign({}, x, { race: x.post })), now = window.GPT && GPT.now ? GPT.now() : Date.now();
    const list = TF.staffed.map(p => TF.status(p, sw, now));
    return `<section class="rk-box"><h3>Traffic posts</h3><p class="muted">From the Traffic Management Plan. A post can stand down once every sweep passing it is through.</p><ul class="rk-list">${list.map(x => {
      const next = x.shifts.find(s => !s.z || s.z > now);
      return `<li><b>${esc(x.post.name)}</b> ${x.clear ? '<span class="sh-lv green">Sweeps through</span>' : x.on ? '<span class="sh-lv amber">On now</span>' : ''}<small>${esc(x.passes.map(y => y.race + (y.pass ? ' ' + y.pass : '') + (y.sweep ? ': sweep through ' + hm(y.sweep.t) : y.first ? ': first ' + hm(y.first) : '')).join(' · ') || 'Road closure')}${next && !x.on ? ' · next shift ' + esc(hm(next.a)) : ''}</small></li>`; }).join('')}</ul></section>`;
  }
  function bind() {
    $('shRef').addEventListener('click', load);
    if ($('shBibF')) $('shBibF').addEventListener('submit', e => { e.preventDefault(); bibQ = $('shBib').value.replace(/[^0-9A-Za-z]/g, ''); render(); });
    if ($('shAllOut')) $('shAllOut').addEventListener('click', () => { allOut = !allOut; render(); });
    $('shShow').addEventListener('click', () => { showCodes = !showCodes; render(); });
    $('shIssue').addEventListener('click', async () => {
      const c = Object.assign({}, codes), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      PLACES.forEach(p => { if (!c[p]) c[p] = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => A[b % A.length]).join(''); });
      try { const j = await api('/rc/stn', { codes: c }); codes = j.codes; showCodes = true; render(); } catch (e) { err = e.message; render(); }
    });
    $('shHold').addEventListener('click', () => { holdPick = holdPick ? null : { posts: ['*'], text: 'Hold runners at your station until ' + ST.hq + ' releases the hold.' }; render(); });
    if (holdPick) {
      box.querySelectorAll('input[data-hp]').forEach(cb => cb.addEventListener('change', () => {
        const v = cb.dataset.hp;
        holdPick.posts = v === '*' ? (cb.checked ? ['*'] : []) : (cb.checked ? holdPick.posts.filter(x => x !== '*').concat(v) : holdPick.posts.filter(x => x !== v));
        render();
      }));
      $('shHoldText').addEventListener('input', e => { holdPick.text = e.target.value; });
      $('shHoldX').addEventListener('click', () => { holdPick = null; render(); });
      $('shHoldGo').addEventListener('click', async () => {
        if (!holdPick.posts.length) return;
        if (!who()) { alert('Put your name in the box at the top of the Control tab first.'); return; }
        try { await api('/rc/stn', { hold: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), posts: holdPick.posts, text: holdPick.text.trim() }); holdPick = null; await load(); } catch (e) { err = e.message; render(); }
      });
    }
    box.querySelectorAll('button[data-rel]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Release the hold? Stations can let runners go.')) return; try { await api('/rc/stn', { release: b.dataset.rel }); await load(); } catch (e) { err = e.message; render(); } }));
    box.querySelectorAll('button[data-req]').forEach(b => b.addEventListener('click', async () => { try { await api('/rc/stn', { request: b.dataset.req, state: b.dataset.s }); await load(); } catch (e) { err = e.message; render(); } }));
  }
  window.StationsHQ = {
    status, stations: () => STATIONS, api,
    onShow() { shown = true; render(); load(); clearInterval(timer); timer = setInterval(() => { const a = document.activeElement; if (!holdPick && !(a && a.id === 'shBib')) load(); }, 20000); },
    onHide() { shown = false; clearInterval(timer); },
    onAuth() { if (shown) { render(); load(); } }
  };
})();
