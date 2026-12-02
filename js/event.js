// Which event this page is for, and where its data lives. Loaded first on every page, before any event data.
//
//   ?event=<id> on any page picks an event (and the phone remembers it). Otherwise the phone's last pick, as long as
//   that event isn't more than 3 days over; otherwise the event that's on now or next (events/events.js), suggested
//   with a bar under the header ("Not your event? Change") until the person says OK or picks another.
//
// Two apps to install, each for every event (one icon each on the home screen, not one per event):
//   SingleTrack        runners and crews (runner.html; manifest-app.webmanifest)
//   SingleTrack Staff  volunteers, Safety Officers, medics and Event HQ (staff.html, which opens the Field app or
//                      Event HQ, whichever this phone used last; manifest-staff.webmanifest)
// An installed app's name and icon can't change, so they're SingleTrack's; the event's own logo shows inside.
// (events/<id>/manifest-*.webmanifest are the old one-app-per-event install files, kept so a phone that installed
// one of those still opens.)
//
//   ST.load('course.js')   writes the event pack's copy of a data file into the page, in order, with this build's
//                          number, so the service worker saves it with the rest of the build.
//   ST.path('x')           the address of a file in the event pack (tiles, the medical plan).
//   ST.has('medical')      whether this event switches a module on.
//   ST.app('Field')        this event's name for one of the apps ("Buffalo Stampede Field").
//   ST.appName             the name on the home screen ("SingleTrack" or "SingleTrack Staff").
//   ST.choose()            opens the event list.
//   ST.hq                  the event's own name for its control room ("Event HQ", "Race Control", "Race HQ").
//   data-module="medical"  on any element: shown only for an event that switches that module on.
// Every page gets an event button in its header (the event's short name): it lists the events, coming up first, and
// opens the same page for the one picked.
// Nothing here names any event but the one picked: each event keeps its own name, logo, icon and install file.
(function () {
  const EVENTS = window.ST_EVENTS || [], KEY = 'stEvent', DAY = 864e5;
  const me = document.currentScript, build = me ? new URL(me.src, location.href).searchParams.get('v') || '' : '';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) { } };
  const end = ev => Date.parse(ev.to + 'T23:59:59+11:00');
  const byId = id => EVENTS.find(e => e.id === id);
  const asked = new URLSearchParams(location.search).get('event');
  let ev = asked && byId(asked), suggested = false;
  if (ev) set(ev.id);
  if (!ev) { const k = byId(get()); if (k && end(k) + 3 * DAY > Date.now()) ev = k; }
  if (!ev) { ev = EVENTS.find(e => end(e) + 2 * DAY > Date.now()) || EVENTS[EVENTS.length - 1]; suggested = true; }
  const path = location.pathname;
  const kind = /field\.html$/.test(path) ? 'field' : /runner\.html$/.test(path) ? 'runner' : 'staff';
  // The staff app opens whichever staff page this phone used last (staff.html).
  try { if (/field\.html$/.test(path)) localStorage.setItem('stStaffPage', 'field'); else if (/(index\.html|\/)$/.test(path)) localStorage.setItem('stStaffPage', 'hq'); } catch (e) { }
  const base = 'events/' + ev.id + '/';
  window.ST = {
    event: ev, events: EVENTS, build,
    path: f => base + f,
    load: f => document.write('<script src="' + base + f + (build ? '?v=' + build : '') + '"><\/script>'),
    has: m => !ev.modules || ev.modules.includes(m),
    app: k => ev.name + ' ' + k,
    appName: kind === 'runner' ? 'SingleTrack' : 'SingleTrack Staff',
    suggested,
    choose: () => openPicker(),
    hq: ev.hq || 'Event HQ',
    // Another event: this page again with ?event=, which the phone then remembers.
    pick: id => { const u = new URL(location.href); u.searchParams.set('event', id); location.href = u.href; }
  };
  // The page's install file and home screen icon: one of the two SingleTrack apps, the same for every event, so a
  // phone only ever installs it once. Which event it opens on is remembered inside the app.
  const app = kind === 'runner' ? 'app' : 'staff';
  const link = (rel, href, extra) => { const l = document.querySelector('link[rel="' + rel + '"]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel })); l.href = href; Object.assign(l, extra || {}); };
  link('manifest', 'manifest-' + app + '.webmanifest');
  link('apple-touch-icon', 'icons/' + app + '-180.png');
  link('icon', 'icons/' + app + '-48.png', { type: 'image/png' });
  // The name under the icon on an iPhone.
  const meta = document.head.appendChild(document.createElement('meta'));
  meta.name = 'apple-mobile-web-app-title'; meta.content = window.ST.appName;
  // The event's own logo and name in the header and the page title (the pages themselves only say "SingleTrack").
  const NAMES = { staff: 'Safety', field: 'Field', runner: 'Runner' };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('img.brand-logo').forEach(img => { if (ev.logo) { img.src = base + ev.logo; img.width = ev.logoW || img.width; } img.alt = ev.name; });
    document.querySelectorAll('img.gate-logo').forEach(img => { if (ev.logoLight) img.src = base + ev.logoLight; img.alt = ev.name; });
    document.querySelectorAll('a.brand').forEach(a => a.setAttribute('aria-label', ev.name + ' ' + NAMES[kind]));
    document.querySelectorAll('[data-st-name]').forEach(el => { el.textContent = ev.name + ' ' + el.getAttribute('data-st-name'); });
    document.title = document.title.replace(/^SingleTrack\b/, ev.name);
    document.querySelectorAll('[data-module]').forEach(el => { if (!window.ST.has(el.getAttribute('data-module'))) { el.hidden = true; el.style.display = 'none'; } });
    picker();
    suggest();
  });
  // ---------- the event picker ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dates = e => { const f = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Australia/Melbourne' }), a = new Date(e.from + 'T12:00:00+11:00'), b = new Date(e.to + 'T12:00:00+11:00');
    return e.from === e.to ? f.format(a) : a.getMonth() === b.getMonth() ? a.getDate() + ' to ' + f.format(b) : f.format(a) + ' to ' + f.format(b); };
  function picker() {
    const top = document.querySelector('header.top .brand');
    if (!top || document.getElementById('stEvBtn')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'stEvBtn'; btn.className = 'st-evbtn'; btn.setAttribute('aria-haspopup', 'dialog');
    btn.innerHTML = esc(ev.short || ev.name) + ' <span aria-hidden="true">▾</span>'; btn.title = 'Change event';
    top.after(btn);
    btn.addEventListener('click', openPicker);
  }
  // The event list. On the Field app and Event HQ it also has the way across to the other one.
  function openPicker() {
    const now = Date.now(), on = EVENTS.filter(e => end(e) + 3 * DAY > now), past = EVENTS.filter(e => end(e) + 3 * DAY <= now).reverse();
    const row = e => `<button type="button" class="st-evrow${e.id === ev.id ? ' on' : ''}" data-id="${esc(e.id)}"><b>${esc(e.name)}</b><span>${esc(e.place || '')} · ${esc(dates(e))}</span></button>`;
    const other = /field\.html$/.test(path) ? ['index.html', 'Open ' + (ev.hq || 'Event HQ')] : /(index\.html|\/)$/.test(path) ? ['field.html', 'Open the Field app'] : null;
    const d = document.createElement('dialog');
    d.className = 'st-evdlg';
    d.innerHTML = `<h2>Events</h2>${on.length ? '<h3>Coming up</h3>' + on.map(row).join('') : ''}${past.length ? '<h3>Past events</h3>' + past.map(row).join('') : ''}` +
      (other ? `<p class="st-evother"><a href="${other[0]}">${esc(other[1])}</a></p>` : '') + '<button type="button" class="btn st-evclose">Close</button>';
    document.body.appendChild(d);
    d.addEventListener('click', e => {
      const r = e.target.closest('.st-evrow');
      if (r) { set(r.dataset.id); if (r.dataset.id !== ev.id) window.ST.pick(r.dataset.id); else { d.close(); hideSuggest(); } }
      else if (e.target.closest('.st-evclose') || e.target === d) d.close();
    });
    d.addEventListener('close', () => d.remove());
    d.showModal();
  }
  // The event the app chose for itself (nothing picked on this phone yet, or the last pick is over): say which, and
  // offer the others. OK keeps it, and the bar doesn't show again.
  function suggest() {
    if (!suggested || EVENTS.length < 2 || document.getElementById('stSuggest')) return;
    const top = document.querySelector('header.top');
    if (!top) return;
    const bar = document.createElement('div');
    bar.id = 'stSuggest'; bar.className = 'st-suggest'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>Showing <b>${esc(ev.name)}</b>, ${esc(dates(ev))}. Not your event?</span>` +
      '<span class="st-sgbtns"><button type="button" class="st-sgchange">Change</button><button type="button" class="st-sgok">OK</button></span>';
    top.after(bar);
    bar.querySelector('.st-sgchange').onclick = openPicker;
    bar.querySelector('.st-sgok').onclick = () => { set(ev.id); hideSuggest(); };
  }
  function hideSuggest() { const b = document.getElementById('stSuggest'); if (b) b.remove(); }
})();
