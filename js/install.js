// The step from the web page to the installed app, which people miss: after adding the app to the home screen they
// carry on in the browser. So, once it's added:
//   - Android tells the page (appinstalled); on iPhone the install steps end with an "I've added it" button
//     (STInstall.steps(), or any button with class st-added).
//   - Either way a screen shows the app's own icon and says: leave the browser, find this icon, tap it.
//   - Back in the browser later, a bar at the top says the app is on this phone and to open it from there.
// Nothing shows in the installed app itself, or on a computer.
(function () {
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const KEY = 'stAdded-' + (ST.appShort === 'ST Staff' ? 'staff' : 'app');
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const name = ST.appShort, icon = ST.appIcon;
  const ICON = `<img class="st-inst-icon" src="${icon}" alt="" width="72" height="72">`;

  // The install steps for an iPhone, ending with "I've added it".
  const steps = () => `<ol class="rn-steps"><li>Tap <b>Share</b> <span class="rn-ico">⬆︎</span> at the bottom of Safari (or the top on iPad).</li>` +
    `<li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><button type="button" class="fd-big st-added">I've added it</button>`;

  // "Now open the app": the icon, and what to do, for this phone.
  function done() {
    set(KEY, '1');
    if (STANDALONE || document.getElementById('stInst')) return;
    const w = document.createElement('div');
    w.id = 'stInst'; w.className = 'rn-intro st-inst'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = `<div class="rn-intro-card"><p class="rn-ok">✓ ${name} is on your home screen</p>` +
      `<h2>Now open it from there</h2>` +
      `<ol class="rn-steps"><li>${IOS ? 'Swipe up from the bottom of the screen (or press the Home button) to leave Safari.' : 'Go to your home screen. You can close this browser tab.'}</li>` +
      `<li>Find this icon and tap it:</li></ol><div class="st-inst-app">${ICON}<span>${name}</span></div>` +
      `<p class="fd-hint">From now on, always open ${name} from your home screen, not from the link. It works with no signal there${IOS ? ', and on iPhone it keeps its own copy of the map' : ''}.</p>` +
      `<button type="button" class="btn st-inst-close">Keep using the browser for now</button></div>`;
    document.body.appendChild(w);
    document.body.classList.add('rn-noscroll');
    // Any guide still open underneath is done with.
    document.querySelectorAll('.rn-intro:not(#stInst)').forEach(x => { if (!x.hidden) { const s = x.querySelector('.rn-intro-skip'); if (s) s.click(); } });
    w.querySelector('.st-inst-close').onclick = () => { w.remove(); document.body.classList.remove('rn-noscroll'); bar(); };
  }

  // Back in the browser with the app already added: say so at the top of the page.
  function bar() {
    if (STANDALONE || !PHONE || get(KEY) !== '1' || sessionStorage.getItem('stInstBar') === 'x' || document.getElementById('stInstBar')) return;
    const top = document.querySelector('header.top');
    if (!top) return;
    const b = document.createElement('div');
    b.id = 'stInstBar'; b.className = 'st-instbar';
    b.innerHTML = `<img src="${icon}" alt="" width="36" height="36"><span>You're in the browser. <b>${name}</b> is on your home screen: open it from there. <button type="button" class="st-instagain">Not there? Install it again</button></span><button type="button" class="st-instx" aria-label="Hide">✕</button>`;
    top.after(b);
    b.querySelector('.st-instx').onclick = () => { b.remove(); try { sessionStorage.setItem('stInstBar', 'x'); } catch (e) { } };
    b.querySelector('.st-instagain').onclick = () => { forget(); location.reload(); };
  }
  // The phone only remembers that the app was added; it can't see it being removed. So: "Not there?" above, and on
  // Android, Chrome offering to install it (beforeinstallprompt) means it isn't installed any more.
  function forget() {
    try { localStorage.removeItem(KEY); sessionStorage.removeItem('stInstBar'); } catch (e) { }
    const b = document.getElementById('stInstBar'); if (b) b.remove();
  }
  addEventListener('beforeinstallprompt', forget);

  addEventListener('appinstalled', done);
  document.addEventListener('click', e => { if (e.target.closest('.st-added')) done(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar); else bar();
  window.STInstall = { IOS, STANDALONE, steps, done };
})();
