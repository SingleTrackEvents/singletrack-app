// Sweep progress (docs/SCOPE.md 4.4, STE-SOP-103). The sweep pair signs in on the field app's Race tab with the team
// code, picks their race and names their sweep ("100k Sweep 1"), then confirms each section clear as they pass each
// checkpoint, and the course swept at the finish. Each step goes to Event HQ's log and the Stations tab.
//
// From the tracking and timing feeds (js/tracking.js), the sweep and HQ both see:
//   Still out   runners in that race on course ahead of the sweep (they're still to come in).
//   Behind      runners the sweep has passed who aren't finished or withdrawn: someone to check on.
// Everything waits on the phone with no signal and sends when there is. The inReach stays the backup.
(function () {
  if (!window.ST || !ST.has('sweep')) return;
  const box = document.getElementById('swBody'), R = () => window.GPT_RACES || { stages: {}, races: [] };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tf = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const hm = t => tf.format(new Date(t)).replace(',', '');
  const mel = s => s ? Date.parse(s + ':00+11:00') : null;
  const clock = () => window.GPT && GPT.now ? GPT.now() : Date.now();

  // ---------- shared with HQ: who is still out, and who is behind a sweep ----------
  const stageOf = id => R().stages[id];
  // The runner's race: from the timing list (the relay is on the 100k), else the course their tracker is on.
  function inRace(r, id) {
    const c = r.chip, st = stageOf(id);
    if (c && c.raceKey) return c.raceKey === id;
    const E = r.pos && r.pos.course;
    return !!(E && st && (E.id === st.course || (E.main && (!st.course || st.course === '100'))));
  }
  function field(id, sweepKm) {
    const T = window.GPTTracking;
    if (!T || !T.list) return null;
    const on = T.list().filter(r => inRace(r, id) && r.pos && !r.pos.done && (r.pos.onCourse || r.pos.atAid || r.pos.stale)), km = r => T.cur ? T.cur(r) : r.pos.km;
    return { ahead: on.filter(r => km(r) > sweepKm + 0.3), behind: on.filter(r => km(r) < sweepKm - 0.3).sort((a, b) => km(a) - km(b)), km };
  }
  // Each sweep's progress from its entries: [{ race, sweep, steps, last, km }].
  function progress(rows) {
    const by = new Map();
    rows.filter(x => x.step).sort((a, b) => a.t - b.t).forEach(x => {
      const k = x.race + '|' + (x.sweep || ''), g = by.get(k) || { race: x.race, sweep: x.sweep || 'Sweep', steps: [] };
      g.steps.push(x); by.set(k, g);
    });
    return [...by.values()].map(g => { const last = g.steps[g.steps.length - 1], clr = g.steps.filter(x => x.step === 'clear'); return Object.assign(g, { last, km: last.step === 'done' ? Infinity : clr.length ? Math.max(...clr.map(x => x.km || 0)) : 0, done: last.step === 'done' }); });
  }
  window.STSweep = { field, progress, inRace, hm };
  if (!box) return;

  // ---------- the sweep pair's phone ----------
  const LV = window.GPTLive, base = () => LV && LV.base ? LV.base() : '';
  const K = 'st.sweep.' + ST.event.id + (window.GPTDemo && GPTDemo.rcBase ? '.demo' : '') + '.';
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(K + k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { } };
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  let me = load('me', { code: '', who: '', race: '', sweep: '' }), q = load('q', []), rows = [], msg = '', busy = false, open = false;

  async function call(path, body) {
    const r = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
    return j;
  }
  async function flush() {
    if (busy || !me.code || !base()) return;
    busy = true;
    try {
      if (q.length) { const s = new Set((await call('/sweep/add', { code: me.code, entries: q.slice(0, 20) })).saved); q = q.filter(e => !s.has(e.id)); save('q', q); }
      rows = (await call('/sweep/list', { code: me.code })).rows || []; msg = '';
    } catch (e) { msg = e.status === 401 ? 'The team code has changed. Sign in again.' : e.status ? e.message : 'No signal. Kept on this phone and sent when there is.'; if (e.status === 401) { me.code = ''; save('me', me); } }
    busy = false; render();
  }
  const add = e => { q.push(Object.assign({ id: rid(), t: clock(), who: me.who, race: me.race, sweep: me.sweep }, e)); save('q', q); render(); flush(); };
  const mine = () => { const m = new Map(rows.map(x => [x.id, x])); q.forEach(x => m.set(x.id, x)); return [...m.values()].filter(x => x.race === me.race && (x.sweep || '') === me.sweep); };
  const races = () => (R().races || []).filter(r => r.stages.length === 1 && stageOf(r.stages[0]) && stageOf(r.stages[0]).points.length > 2 && !/relay/i.test(r.label));

  function render() {
    if (!me.code || !me.race) {
      box.innerHTML = `<section class="fd-card"><h2>Sweep</h2><p class="fd-hint">For the sweep pair: confirm each section clear as you pass each checkpoint. ${esc(ST.hq)} sees it at once, with who is still out ahead of you.</p>
        ${open ? `<form id="swIn"><label class="fd-label" for="swRace">Race</label><select id="swRace" class="stn-in">${races().map(r => `<option value="${esc(r.stages[0])}"${me.race === r.stages[0] ? ' selected' : ''}>${esc(r.label)}</option>`).join('')}</select>
        <label class="fd-label" for="swName">Your sweep</label><input id="swName" class="stn-in" maxlength="30" placeholder="e.g. 100k Sweep 1" value="${esc(me.sweep)}">
        <label class="fd-label" for="swWho">Your names</label><input id="swWho" class="stn-in" maxlength="40" value="${esc(me.who)}">
        <label class="fd-label" for="swCode">Team code</label><input id="swCode" class="stn-in" maxlength="20" autocomplete="off" autocapitalize="characters">
        <button class="btn primary" type="submit">Start sweeping</button><p id="swMsg" class="fd-hint" role="status"></p></form>` : '<button class="btn" id="swOpen" type="button">I\'m on a sweep</button>'}</section>`;
      if ($('swOpen')) $('swOpen').addEventListener('click', () => { open = true; render(); });
      if ($('swIn')) $('swIn').addEventListener('submit', async ev => {
        ev.preventDefault();
        const race = $('swRace').value, sweep = $('swName').value.trim(), who = $('swWho').value.trim(), code = $('swCode').value.trim();
        if (!sweep || !who || !code) { $('swMsg').textContent = 'Your sweep, your names and the team code, please.'; return; }
        $('swMsg').textContent = 'Checking…';
        try { rows = (await call('/sweep/list', { code })).rows || []; me = { code, who, race, sweep }; save('me', me); if (LV && LV.setRole) LV.setRole('sweep', ''); if (!mine().some(x => x.step === 'start')) add({ step: 'start' }); else render(); }
        catch (e) { $('swMsg').textContent = e.status ? e.message : 'No signal. Try again when there is.'; }
      });
      return;
    }
    const st = stageOf(me.race), pts = st ? st.points.slice(1) : [], M = mine(), P = progress(M)[0], km = P ? P.km : 0, now = clock();
    const cleared = p => M.find(x => x.step === 'clear' && x.point === p.name) || (p === pts[pts.length - 1] && M.find(x => x.step === 'done'));
    const nextIdx = pts.findIndex(p => !cleared(p)), F = field(me.race, km === Infinity ? 1e9 : km);
    const unsent = q.length || msg ? `<p class="care-unsent">${q.length ? q.length + ' waiting to send. ' : ''}${esc(msg)}</p>` : '';
    box.innerHTML = `<section class="fd-card sweep-card"><h2>${esc(me.sweep)}</h2><p class="fd-hint">${esc(me.who)} · ${esc((races().find(r => r.stages[0] === me.race) || {}).label || me.race)} · <button type="button" class="linkbtn" id="swOut">Stop</button></p>${unsent}
      ${F ? `<p class="sw-field"><b>${F.ahead.length}</b> still out ahead of you${F.behind.length ? ` · <b class="stn-late">${F.behind.length} behind you</b>` : ''}</p>
        ${F.behind.length ? `<ul class="care-list">${F.behind.slice(0, 8).map(r => `<li><b>Bib ${esc(r.bib)}</b> ${esc(r.name || '')}<small>km ${F.km(r).toFixed(1)}${r.pos.ageMs != null ? ', last seen ' + Math.round(r.pos.ageMs / 60000) + ' min ago' : ''}. Check on them, or tell ${esc(ST.hq)}.</small></li>`).join('')}</ul>` : ''}` : '<p class="fd-hint">Who is still out shows here once the tracking is live.</p>'}
      <ul class="sw-pts">${pts.map((p, i) => { const c = cleared(p), last = i === pts.length - 1;
        return `<li class="${c ? 'done' : i === nextIdx ? 'next' : ''}"><span><b>${esc(p.name)}</b><small>km ${p.km}${p.cutoff ? ' · cut-off ' + esc(hm(mel(p.cutoff))) : ''}</small></span>${c ? `<span class="sw-ok">Clear ${esc(hm(c.t))}</span>` : i === nextIdx ? `<button class="btn primary" type="button" data-pt="${i}">${last ? 'Finished: course swept' : 'Section clear'}</button>` : ''}</li>`; }).join('')}</ul>
      <p class="fd-hint">Tap when you're through each checkpoint with nobody left behind on the section before it. No signal: carry on, it sends when there is, and keep the inReach on.</p></section>`;
    $('swOut').addEventListener('click', () => { if (confirm('Stop sweeping on this phone?')) { me = { code: '', who: me.who, race: '', sweep: me.sweep }; save('me', me); open = false; render(); if (LV && LV.setRole) LV.setRole('sweep', null); } });
    box.querySelectorAll('button[data-pt]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.pt, p = pts[i], last = i === pts.length - 1, F2 = field(me.race, p.gk != null ? p.gk : p.km);
      if (F2 && F2.behind.length && !confirm(F2.behind.length + ' runner' + (F2.behind.length === 1 ? ' is' : 's are') + ' shown behind this point. Section clear anyway?')) return;
      add(last ? { step: 'done', point: p.name, km: p.gk != null ? p.gk : p.km } : { step: 'clear', point: p.name, km: p.gk != null ? p.gk : p.km });
    }));
  }
  function $(id) { return document.getElementById(id); }
  render(); flush();
  setInterval(() => { if (document.visibilityState === 'visible' && me.code) flush(); else if (me.code) render(); }, 30000);
  addEventListener('online', flush);
  if (window.GPTTracking && GPTTracking.onUpdate) GPTTracking.onUpdate(() => { if (me.code && !(document.activeElement || document.body).closest('#swBody')) render(); });
})();
