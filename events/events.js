// Every event the app knows, in date order. Each one's data lives in events/<id>/ (its event pack): courses, races,
// aid stations, posts, weather settings, schedule, gear and its own saved topo map. js/event.js picks one.
//   hq: the event's own name for its control room. color: its home screen icon's background.
//   logo: for the dark header bar; logoLight: for light backgrounds (the first-run intro).
//   modules: the parts of the app this event switches on (see js/event.js, ST.has).
//   theme: the event's colours, from its logo (see ST_THEMES below; a Running Wild event takes the series colours).
//   photo: a race photo in the pack, about 1400px wide and under 250 KB; photoBy: who took it (shown on the photo).
//   precache: saved on every phone when the app installs, so it works offline before anyone opens it. Keep this to
//   the events coming up (a pack can be over 1 MB); any other event is saved the first time someone opens it.
// Colours, from the logos. solid: headers, the bottom bar and the Home card (solidDark at night). solid2: the main
// buttons. accent: the stripe under the header and the type on solid (accentInk on accent; accentSoft behind it).
// link: links by day. An event without a theme of its own, or its series', keeps the app's defaults (css/app.css).
window.ST_THEMES = {
  // The Running Wild logo: green with cream type.
  'Running Wild': { solid: '#36563c', solidDark: '#1c2e20', solid2: '#4a6d51', btnHover: '#2c4731', accent: '#dad7c5', accentInk: '#1c2e20', accentSoft: 'rgba(218,215,197,.18)', link: '#36563c' }
};
window.ST_EVENTS = [
  { id: 'buller-2026', name: 'Mt Buller SkyRun', short: 'Buller', series: 'Running Wild', place: 'Mt Buller, Victoria', hq: 'Event HQ', color: '#223c2c',
    from: '2026-12-06', to: '2026-12-06', logo: 'logo.png', logoW: 77, logoLight: 'logo-light.png', precache: true,
    photo: 'photo.jpg', photoBy: 'Kalan Howse',
    modules: ['find', 'weather', 'control', 'field', 'tracking', 'timing', 'aid'] },
  { id: 'buffalo-2027', name: 'Buffalo Stampede', short: 'Buffalo', series: 'SingleTrack', place: 'Bright, Victoria', hq: 'Event HQ', color: '#1d1d1b',
    from: '2027-03-19', to: '2027-03-21', logo: 'logo.png', logoW: 84, logoLight: 'logo-light.png',
    photo: 'photo.jpg', photoBy: '',
    // The Buffalo Stampede logo: charcoal, white and Buffalo green.
    theme: { solid: '#1d1d1b', solidDark: '#141413', solid2: '#3a3a36', btnHover: '#2a2a27', accent: '#8bc53f', accentInk: '#141413', accentSoft: 'rgba(139,197,63,.18)', link: '#4c7a17' },
    modules: ['find', 'weather', 'control', 'field', 'tracking', 'timing', 'medical', 'risk', 'runner', 'crew', 'aid', 'sweep', 'traffic'] }
];
