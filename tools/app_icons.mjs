#!/usr/bin/env node
// The two SingleTrack apps' home screen icons (icons/app-*.png and icons/staff-*.png), from the SingleTrack Events
// logo (icons/singletrack-white.svg, "SingleTrack Events logo white only RGB" from the SingleTrack logo set in Drive).
//
//   node tools/app_icons.mjs
//
//   SingleTrack        the white logo on SingleTrack teal
//   SingleTrack Staff  the white logo on charcoal, with STAFF in teal
// One icon for every event: the event's own logo shows inside the app, not on the home screen (an installed app's
// icon and name can't change after it's installed).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'icons');
const TEAL = '#2aa0b5', CHARCOAL = '#1d1d1b';
const logo = 'data:image/svg+xml;base64,' + readFileSync(join(OUT, 'singletrack-white.svg')).toString('base64');
const bebas = 'data:font/woff2;base64,' + readFileSync(join(ROOT, 'lib', 'fonts', 'bebas-neue-latin.woff2')).toString('base64');
// The logo sits inside the middle circle (80% across) so the round and squircle masks on Android never cut it.
const page = (bg, sub) => `<!DOCTYPE html><html><head><style>
  @font-face { font-family: 'Bebas Neue'; src: url(${bebas}) format('woff2'); }
  html, body { margin: 0; }
  .i { width: 512px; height: 512px; background: ${bg}; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .i img { width: 372px; height: auto; display: block; }
  .s { font: 400 58px 'Bebas Neue', sans-serif; color: ${TEAL}; letter-spacing: 10px; padding-left: 10px; margin-top: 18px; line-height: 1; }
</style></head><body><div class="i"><img src="${logo}" alt="">${sub ? `<div class="s">${sub}</div>` : ''}</div></body></html>`;

const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 512, height: 512 } });
for (const [name, bg, sub] of [['app', TEAL, ''], ['staff', CHARCOAL, 'STAFF']]) {
  for (const sz of [48, 180, 192, 512]) {
    await p.setViewportSize({ width: 512, height: 512 });
    await p.setContent(page(bg, sub), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    // Each size drawn at its own size (CSS zoom), rather than shrunk from the big one.
    await p.evaluate(z => { document.body.style.zoom = z; }, sz / 512);
    await p.setViewportSize({ width: sz, height: sz });
    await p.screenshot({ path: join(OUT, `${name}-${sz}.png`), clip: { x: 0, y: 0, width: sz, height: sz } });
  }
  console.log(`icons/${name}-*.png`);
}
await browser.close();
