// Mt Buller SkyRun 2026: the aid stations and bib log posts, Melbourne local time.
//   aid:    each aid station's session, set from races.js: open 30 minutes before the first runner (the race sheet's
//           estimate), close 30 minutes after the last cut-off through it. To confirm against the Event Operations
//           Schedule.
//   bibs:   where runners' bibs are logged by hand on the field app's Station tab (no timing mats on course). The last
//           one is where HQ's "not logged since" list counts runners as nearly home.
//   parts:  the Station tab kept to what Running Wild needs: report in, stocktake, ask HQ, withdrawals (holds always).
window.ST_COVER = {
  marginMin: 20,
  medical: [],
  aid: [
    { name: 'Mt Stirling aid station', from: '2026-12-06T08:15', to: '2026-12-06T12:30' },
    { name: 'Mirimbah Park aid station', from: '2026-12-06T09:45', to: '2026-12-06T14:30' }
  ],
  bibs: ['Mt Stirling aid station', "Craig's Hut gate", 'Mirimbah Park aid station', 'Northside Express', 'Mt Buller summit'],
  parts: ['report', 'stock', 'ask', 'withdraw']
};
