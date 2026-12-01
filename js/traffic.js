// Traffic posts and road crossings (docs/SCOPE.md 4.4), from events/<id>/traffic.js (the event's Traffic Management
// Plan). Three parts:
//   Map layer   every crossing, closure and sign on the maps, ticked on or off from the layers button.
//   Their card  on the field app's Race tab, a traffic marshal signs in with the team code and picks their post: what
//               to do there, their shift, each race passing (first runner and cut-off from the race sheet), how many
//               runners are still to come (from the tracking) and whether each race's sweep is through, so they know
//               when they can stand down. Sweep progress comes to them as alerts too (role 'traffic', js/live.js).
//   For HQ      GPTTraffic.status(): each staffed post with its races and whether the sweeps are through.
(function () {
  const TD = window.ST_TRAFFIC;
  if (!TD || !window.ST || !ST.has('traffic')) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tf = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const hm = t => tf.format(new Date(t)).replace(',', '');
  const mel = s => s ? Date.parse(s + ':00+11:00') : null;
  const clock = () => window.GPT && GPT.now ? GPT.now() : Date.now();
  const R = () => window.GPT_RACES || { stages: {}, races: [] };
  const POSTS = TD.posts, STAFFED = POSTS.filter(p => p.staffed);

  // ---------- the races passing a post ----------
  // Each race whose course comes close, at each place it passes (twice on an out and back), with the first
  // runner's time and the cut-off there taken between the race sheet's checkpoints by km.
  const cache = new Map();
  function passes(p) {
    if (cache.has(p.id)) return cache.get(p.id);
    const G = window.GPT, out = [];
    if (!G) return out;
    Object.values(R().stages).forEach(st => {
      if (p.races && !p.races.includes(st.id)) return;
      const E = st.course && st.course !== '100' ? G.course(st.course) : G;
      if (!E || !E.snap || (st.course && st.course !== '100' && E === G)) return;
      // (Within 200 m, or 500 m where the plan names the race: its points don't always sit on our GPX line.)
      const s = E.snap(p.lat, p.lon); if (s.offM > (p.races ? 500 : 200)) return;
      const P = st.points, k0 = P[0].gk != null ? P[0].gk : P[0].km, k1 = P[P.length - 1].gk != null ? P[P.length - 1].gk : P[P.length - 1].km;
      const kms = [E.route[s.ic][2]].concat((E.revisits ? E.revisits(s.ic, 150) : []).map(i => E.route[i][2])).filter(k => k >= k0 - 0.2 && k <= k1 + 0.2).sort((a, b) => a - b);
      const at = (km, f) => { const Q = P.map(x => ({ km: x.gk != null ? x.gk : x.km, t: mel(x[f]) })).filter(x => x.t); for (let i = 1; i < Q.length; i++) if (km <= Q[i].km) { const a = Q[i - 1], b = Q[i]; return a.t + (b.t - a.t) * (km - a.km) / ((b.km - a.km) || 1); } return Q.length ? Q[Q.length - 1].t : null; };
      const race = (R().races || []).find(r => r.stages.length === 1 && r.stages[0] === st.id);
      kms.forEach((km, i) => out.push({ race: race ? race.short : st.label, stage: st.id, km, pass: kms.length > 1 ? (i ? 'second pass' : 'first pass') : '', first: at(km, 'first'), cut: at(km, 'cutoff') }));
    });
    out.sort((a, b) => a.first - b.first);
    cache.set(p.id, out);
    return out;
  }
  // Each sweep's furthest section clear by race (rows from /sweep/list or HQ's /rc/stn), and whether it's past km.
  const sweepPast = (rows, stage, km) => { const P = window.STSweep ? STSweep.progress(rows.filter(x => x.race === stage)) : []; const g = P.find(x => x.done || x.km >= km - 0.1); return g ? (g.done ? g.last : g.steps.filter(x => x.step === 'clear' && x.km >= km - 0.1)[0] || g.last) : null; };
  function status(p, rows, now) {
    now = now || clock();
    const ps = passes(p).map(x => Object.assign({}, x, { sweep: sweepPast(rows || [], x.stage, x.km) }));
    // The shifts: the plan's own, or one per race passing (from 30 minutes before its first runner to its cut-off there),
    // joined where they overlap. A plan start time (from) moves the first shift's start.
    let shifts = p.shifts ? p.shifts.map(s => ({ a: mel(s[0]), z: mel(s[1]), what: s[2] })) : [];
    if (!p.shifts && ps.length) {
      ps.map(x => ({ a: x.first - 30 * 60e3, z: x.cut || x.first + 3600e3, what: x.race + (x.pass ? ' ' + x.pass : '') })).sort((x, y) => x.a - y.a)
        .forEach(x => { const l = shifts[shifts.length - 1]; if (l && x.a <= l.z) { l.z = Math.max(l.z, x.z); l.what += ', ' + x.what; } else shifts.push(x); });
      if (p.from) { const f = mel(p.from), i = shifts.findIndex(x => x.z > f); if (i >= 0) shifts[i].a = f; }
    } else if (!p.shifts && p.from) shifts = [{ a: mel(p.from), z: null, what: '' }];
    const clear = ps.length && ps.every(x => x.sweep), on = shifts.some(s => s.a <= now && (!s.z || now < s.z || (!clear && p.to === 'sweep')));
    return { post: p, passes: ps, shifts, clear, on };
  }

  // ---------- the map layer ----------
  function layer() {
    const g = L.layerGroup();
    POSTS.forEach(p => L.circleMarker([p.lat, p.lon], { radius: p.staffed ? 7 : 4, color: p.staffed ? '#b9500e' : '#6e6e6e', weight: 2, fillColor: p.staffed ? '#f39c12' : '#bbb', fillOpacity: 0.9 })
      .bindPopup(`<b>${esc(p.name)}</b><br>${p.staffed ? '<b>Traffic post.</b> ' : ''}${esc(p.note || '')}`).addTo(g));
    return g;
  }
  window.GPTTraffic = { posts: POSTS, staffed: STAFFED, passes, status, hm,
    overlay(map, on) { if (window.L && window.GPTBaseMap && GPTBaseMap.overlay) GPTBaseMap.overlay(map, 'Traffic posts and road signs', layer(), !!on); } };

  // ---------- the traffic marshal's card (field app) ----------
  // Started once the page has loaded: it uses the tracking (js/tracking.js) and the sweeps (js/sweep.js), which load later.
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', card); else card();
  function card() {
  const box = document.getElementById('tfBody');
  if (!box) return;
  const LV = window.GPTLive, base = () => LV && LV.base ? LV.base() : '';
  const K = 'st.traffic.' + ST.event.id + (window.GPTDemo && GPTDemo.rcBase ? '.demo' : '') + '.';
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(K + k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { } };
  let me = load('me', { code: '', post: '' }), rows = [], open = false, msg = '';
  const $ = id => document.getElementById(id);
  async function call(path, body) {
    const r = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; }
    return j;
  }
  async function refresh() {
    if (!me.code || !base()) return render();
    try { rows = (await call('/sweep/list', { code: me.code })).rows || []; msg = ''; }
    catch (e) { msg = e.status === 401 ? 'The team code has changed. Sign in again.' : e.status ? e.message : 'No signal: sweep news when there is.'; if (e.status === 401) { me.code = ''; save('me', me); } }
    render();
  }
  const role = () => { if (LV && LV.setRole) LV.setRole('traffic', me.code && me.post ? me.post : null); };
  function render() {
    const p = me.code && STAFFED.find(x => x.id === me.post);
    if (!p) {
      box.innerHTML = `<section class="fd-card"><h2>Traffic post</h2><p class="fd-hint">For traffic controllers and road crossing marshals: your post, your shift, the runners due and when the sweep is through.</p>
        ${open ? `<form id="tfIn"><label class="fd-label" for="tfPost">Your post</label><select id="tfPost" class="stn-in">${STAFFED.map(x => `<option value="${esc(x.id)}"${me.post === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
          <label class="fd-label" for="tfCode">Team code</label><input id="tfCode" class="stn-in" maxlength="20" autocomplete="off" autocapitalize="characters">
          <button class="btn primary" type="submit">Go to my post</button><p id="tfMsg" class="fd-hint" role="status"></p></form>` : '<button class="btn" id="tfOpen" type="button">I\'m on a traffic post</button>'}</section>`;
      if ($('tfOpen')) $('tfOpen').addEventListener('click', () => { open = true; render(); });
      if ($('tfIn')) $('tfIn').addEventListener('submit', async ev => {
        ev.preventDefault();
        const post = $('tfPost').value, code = $('tfCode').value.trim();
        if (!code) { $('tfMsg').textContent = 'The team code, please.'; return; }
        $('tfMsg').textContent = 'Checking…';
        try { rows = (await call('/sweep/list', { code })).rows || []; me = { code, post }; save('me', me); role(); render(); }
        catch (e) { $('tfMsg').textContent = e.status ? e.message : 'No signal. Try again when there is.'; }
      });
      return;
    }
    const now = clock(), s = status(p, rows, now), T = window.GPTTracking, SW = window.STSweep;
    const still = x => { if (!SW || !T || !T.list) return null; const F = SW.field(x.stage, x.km); return F ? F.behind : null; };
    box.innerHTML = `<section class="fd-card"><h2>${esc(p.name)}</h2><p class="fd-hint">Traffic post · <button type="button" class="linkbtn" id="tfOut">Change</button></p>${msg ? `<p class="care-unsent">${esc(msg)}</p>` : ''}
      <p>${esc(p.note || '')}</p>
      ${s.shifts.length ? `<p class="fd-label">Shift</p><ul class="care-list">${s.shifts.map(x => `<li${x.z && now > x.z && (p.to !== 'sweep' || s.clear) ? ' class="past"' : ''}><b>${esc(hm(x.a))} to ${x.z ? esc(hm(x.z)) : 'the sweep'}</b>${x.what ? ' · ' + esc(x.what) : ''}${p.to === 'sweep' ? '<small>Until the sweep is through.</small>' : ''}</li>`).join('')}</ul>` : ''}
      ${s.passes.length ? `<table class="stn-t"><thead><tr><th>Race</th><th>First runner</th><th>Cut-off</th><th>Still to come</th></tr></thead><tbody>${s.passes.map(x => { const b = still(x);
        return `<tr class="${x.sweep ? 'past' : ''}"><td>${esc(x.race)}${x.pass ? '<small>' + esc(x.pass) + '</small>' : ''}</td><td>${x.first ? esc(hm(x.first)) : ''}</td><td>${x.cut ? esc(hm(x.cut)) : ''}</td><td>${x.sweep ? '<b>Sweep through</b><small>' + esc(hm(x.sweep.t)) + '</small>' : x.first && now < x.first - 3 * 3600e3 ? '<small>Later</small>' : b ? '<b>' + b.length + '</b>' + (b.length ? '<small>nearest ' + Math.max(0, x.km - (T.cur ? T.cur(b[b.length - 1]) : b[b.length - 1].pos.km)).toFixed(1) + ' km away</small>' : '') : '<small>With the tracking</small>'}</td></tr>`; }).join('')}</tbody></table>` : ''}
      <p class="${s.clear ? 'sw-ok' : 'fd-hint'}">${s.clear ? 'Every sweep is through. Check with ' + esc(ST.hq) + ', then you can stand down.' : 'Stay on post until the sweep is through. You get an alert as the sweep passes each checkpoint.'}</p></section>`;
    $('tfOut').addEventListener('click', () => { me = { code: '', post: me.post }; save('me', me); open = true; role(); render(); });
  }
  render(); refresh(); role();
  setInterval(() => { if (document.visibilityState === 'visible' && me.code) refresh(); }, 60000);
  if (window.GPTTracking && GPTTracking.onUpdate) GPTTracking.onUpdate(() => { if (me.code && !(document.activeElement || document.body).closest('#tfBody')) render(); });
  }
})();
