// Mt Buller SkyRun 2026: the aid stations and bib log posts, Melbourne local time.
//   aid:    each aid station's session, from the Aid Station Manual v1.2 (open 0815 and 0915). Mt Stirling stays until the
//           45km sweepers are back from Craig's Hut (about 1230, Emergency Management Plan v1.2).
//   bibs:   where runners' bibs are logged on the field app's Station tab, in course order. Mt Stirling, Mirimbah Park,
//           Northside Express and the finish are the bib record points in the plans; Howqua Gap and Craig's Hut are there
//           for a volunteer who can log too. The last one (the finish) is where HQ counts a runner as home.
//   parts:  the Station tab kept to what Running Wild needs: report in, stocktake, ask Event HQ, withdrawals (holds always).
window.ST_COVER = {
  marginMin: 20,
  medical: [],
  aid: [
    { name: 'Mt Stirling aid station', from: '2026-12-06T08:15', to: '2026-12-06T12:30' },
    { name: 'Mirimbah Park aid station', from: '2026-12-06T09:15', to: '2026-12-06T14:30' }
  ],
  bibs: ['Howqua Gap Hut', 'Mt Stirling aid station', "Craig's Hut gate", 'Mirimbah Park aid station', 'Northside Express', 'Finish line'],
  parts: ['report', 'stock', 'ask', 'withdraw']
};
