// Runner app details that aren't in the course sheet: Mt Buller SkyRun 2026, Sunday 6 December 2026.
// From the event's 2026 documents (Event Operations Schedule v1.0 and the runner information). Times are Melbourne
// local time. Race ids are those in races.js: 45k, 36k, 22k, 5k, 2k.
window.GPT_RUNNER_INFO = {
  // Race medical (Race Day Medical): shown as Call race medical. The Aid Station Manual and Volunteer Induction say
  // 1300 375 372, which looks like a typo: Race Day Medical's published number is 1300 375 352.
  medicalPhone: '1300 375 352',
  // No shuttle-only crew points at Buller: crews meet their runner at the start and finish in the Village Square.
  shuttleNote: '',
  // Mandatory gear, by race id. [item, tip]. Items marked (recommended) aren't checked. No public gear page.
  gearSource: '',
  gearNote: 'No gear, no bib: gear is checked at registration. Snake bandages are on sale at registration. Waterproof pants, thermal long pants and an extra mid layer aren\'t needed this year: the forecast is warm.',
  gear: (() => {
    const T = {
      water2: ['2L liquid storage capacity', 'The event is cupless: carry your own bottle or cup.'],
      water1: ['1L liquid storage capacity', 'The event is cupless: carry your own bottle or cup.'],
      water05: ['500 ml liquid storage capacity', 'The event is cupless: carry your own bottle or cup.'],
      phone: ['Fully charged phone'],
      maps: ['Digital offline mapping', 'The event GPX on your watch or phone. Save this app\'s map too.'],
      paper: ['Physical compass, printed map and course notes'],
      snake: ['Snake bite bandage (minimum 10 cm × 2 m)', 'On sale at registration.'],
      snakeRec: ['Snake bite bandage (recommended)', 'On sale at registration.'],
      jacket: ['Waterproof jacket with hood'],
      thermal: ['Long sleeve thermal top'],
      beanie: ['Warm headwear'],
      gloves: ['Warm full finger gloves'],
      blanket: ['Emergency survival blanket'],
      torch: ['One working torch'],
      filter: ['Water filtration or purification (recommended)'],
      ice: ['Ice bandana or neck cooler (recommended)'],
      cup: ['Collapsible cup (recommended)', 'There are no cups at the aid stations.'],
      telstra: ['Telstra mobile coverage (recommended)']
    };
    const L = keys => keys.split(' ').map(k => T[k]);
    const rec = ' filter ice cup telstra';
    const long = L('water2 phone maps paper snake jacket thermal beanie gloves blanket torch' + rec);
    return {
      '45k': long,
      '36k': long,
      '22k': L('water1 phone maps snake jacket thermal beanie gloves blanket' + rec),
      '5k': L('water05 phone jacket thermal beanie gloves snakeRec'),
      '2k': 'none'
    };
  })(),
  // Shown under the aid stations on the Aid tab.
  aidNote: 'Aid stations: Mt Stirling (22km, 36km and 45km; the 45km passes twice) and Mirimbah Park (36km and 45km). Water points: Northside Express (36km and 45km) and Howqua Gap (22km). On the table: water, electrolyte, Coke, ginger beer, gels (two per runner per visit at most), lollies, chips, Mars and Snickers, bananas, oranges and watermelon. There are no cups: carry your own cup or bottle.',
  // Shown under Call race medical on the Help tab.
  helpNote: 'Life-threatening: call 000 first, then Event HQ. On the day we use mobile phones and WhatsApp, not radios. Mt Buller Medical Centre 03 5777 6185. Mansfield District Hospital 03 5775 8800.',
  // Short notices shown at the top, e.g. course changes. { text: '...' }
  notices: [],
  // Event village.
  village: 'Event Village and Event HQ: Village Square, Summit Road, Mt Buller VIC 3723. Registration is at the Village Square Day Shelter.',
  // for: which races see it ('all', race ids, or 'crew' for crews of any race).
  schedule: [
    { day: '2026-12-05', items: [
      ['16:30', 'Registration and gear check (until 7:30 pm), Village Square Day Shelter', 'all'],
      ['19:00', 'Race briefing (until 7:30 pm)', '45k 36k']
    ] },
    { day: '2026-12-06', items: [
      ['07:30', 'Registration and gear check opens, Village Square Day Shelter', '45k 36k'],
      ['07:45', 'Pre-run briefing', '45k 36k'],
      ['08:00', 'Race start, Mt Buller Village', '45k 36k'],
      ['08:00', 'Registration and gear check opens, Village Square Day Shelter', '22k'],
      ['08:45', 'Race briefing', '22k'],
      ['09:00', 'Race start, Mt Buller Village', '22k'],
      ['09:00', 'Registration and gear check (until 10:50 am), Village Square Day Shelter', '5k 2k'],
      ['09:45', 'Race briefing', '5k'],
      ['10:00', 'Race start, Mt Buller Village', '5k'],
      ['10:50', 'Race briefing', '2k'],
      ['11:00', 'Race start, Mt Buller Village', '2k'],
      ['13:00', 'Finish cut-off', '5k'],
      ['14:00', 'Finish cut-off', '22k'],
      ['14:00', 'Presentations, Village Square', 'all'],
      ['17:00', 'Finish cut-off', '45k 36k'],
      ['17:00', 'The event concludes', 'all']
    ] }
  ]
};
