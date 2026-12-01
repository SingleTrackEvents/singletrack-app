// Buffalo Stampede 2027: road crossings, closures and traffic posts, from the BSF2025 TMP Template (Drive, Joe Dorph)
// with its 2025 dates moved to the 2027 race days (Friday 19, Saturday 20, Sunday 21 March 2027), and the parking
// posts the Aid Station Operation Plan v0.3 adds for 2027. To be checked against the 2027 Traffic Management Plan.
//   staffed  traffic controllers on the post: the field app's traffic card shows their shift, the runners due and
//            the sweep (they stand down when the sweep is through); the rest are signs, shown on the maps only.
//   from/to  Melbourne time; to 'sweep' runs until the sweep of every race passing is through.
//   races    the races the post is for (stage ids in races.js); empty: whichever pass within 150 m.
window.ST_TRAFFIC = {
  source: 'BSF2025 TMP Template, dates moved to 2027; BSF27 Aid Station Operation Plan v0.3. Confirm against the 2027 TMP.',
  posts: [
    { id: 'harris-egglestons', name: 'Harris Ln x Egglestons Ln', lat: -36.727176, lon: 146.889268, staffed: true, races: ['100k', '42k'],
      note: 'Traffic controllers stopping cars for runners. Both 100k passes and the 42k.' },
    { id: 'big-walk', name: 'Mount Buffalo Rd, Big Walk crossing', lat: -36.696852, lon: 146.830321, staffed: true,
      note: 'Two traffic controllers stopping cars for runners as they cross, from 07:45 until the sweep is through. 40 km/h signs either side.' },
    { id: 'monolith', name: 'Mount Buffalo Rd, Monolith Track', lat: -36.7277724, lon: 146.8032553, staffed: true, races: ['42k'], from: '2027-03-21T07:15', to: 'sweep',
      note: 'Runners come along Mount Buffalo Rd from the north and turn left onto the Monolith Track. One person stopping cars from the south from 07:15 until the sweep is through (about 07:45). The road towards Lake Catani stays closed southbound until every runner is on the Monolith Track. Saturday: 40 km/h signs for the 100k crossing.' },
    { id: 'chalet-turnoff', name: 'Mount Buffalo Rd, Chalet turnoff', lat: -36.722405, lon: 146.805692, staffed: true, races: ['42k'], from: '2027-03-21T05:45', to: 'sweep',
      note: 'Road to the Chalet closed from 05:45 Sunday. Only the coaches and SingleTrack staff vehicles through.' },
    { id: 'coronation', name: 'Coronation Ave crossing, Bright', lat: -36.7317565, lon: 146.9641836, staffed: true, races: ['42k'],
      note: 'Sunday: two traffic controllers stopping cars both ways for runners crossing from the west side of Coronation Ave into the open paddock. "Runners crossing" signs other days.' },
    { id: 'white-star-1', name: 'White Star Rd (north), start closures', lat: -36.742905, lon: 146.976289, staffed: true, races: ['10k', '100k', '20k'],
      shifts: [['2027-03-19T18:00', '2027-03-19T18:30', '10k start'], ['2027-03-20T06:00', '2027-03-20T06:30', '100k start'], ['2027-03-20T07:30', '2027-03-20T08:00', '20k start']],
      note: 'White Star Rd closed for the 10k, 100k and 20k starts.' },
    { id: 'white-star-2', name: 'White Star Rd (south), start closures', lat: -36.745946, lon: 146.974888, staffed: true, races: ['10k', '100k', '20k'],
      shifts: [['2027-03-19T18:00', '2027-03-19T18:30', '10k start'], ['2027-03-20T06:00', '2027-03-20T06:30', '100k start'], ['2027-03-20T07:30', '2027-03-20T08:00', '20k start']],
      note: 'White Star Rd closed for the 10k, 100k and 20k starts.' },
    { id: 'buckland-parking', name: 'Buckland Valley parking (Harris Lane)', lat: -36.72519, lon: 146.88262, staffed: true, races: ['100k', '42k'], from: '2027-03-20T06:00',
      note: 'Traffic controllers on site from 06:00 Saturday for parking (2027 plan). Keep driveways and the road clear: no parking on both sides from the right-hand bend down to the river.' },
    { id: 'eurobin-parking', name: 'Eurobin Creek parking and Noonameena Bridge', lat: -36.700165, lon: 146.853034, staffed: true, races: ['100k', '42k'],
      note: 'Our crew manages parking: one person at Noonameena Bridge (perpendicular parking) and one at the station (2027 plan). 40 km/h signs both ways, "runners on road" southbound.' },
    // Signs only (the maps show them; nobody is posted).
    { id: 'big-walk-1', name: 'Mount Buffalo Rd, Big Walk (1)', lat: -36.708853, lon: 146.827234, note: '40 km/h signs from both directions.' },
    { id: 'big-walk-2', name: 'Mount Buffalo Rd, Big Walk (2)', lat: -36.703632, lon: 146.829833, note: '40 km/h signs from both directions.' },
    { id: 'big-walk-4', name: 'Mount Buffalo Rd, Big Walk (4)', lat: -36.694021, lon: 146.84041, note: '40 km/h signs from both directions.' },
    { id: 'keatings', name: 'Mount Buffalo Rd, Keatings Track', lat: -36.710311, lon: 146.847773, note: '40 km/h signs from both directions; "runners on road" northbound.' },
    { id: 'harris-1', name: 'Harris Ln', lat: -36.72719, lon: 146.8708, note: 'Runners follow the road for 3 km. Speed reduction signs from both directions.' },
    { id: 'harris-2', name: 'Harris Ln', lat: -36.724676, lon: 146.882198, note: 'Speed reduction signs from both directions.' },
    { id: 'egglestons-dingo', name: 'Egglestons Ln x Dingo Ridge', lat: -36.728554, lon: 146.896723, note: 'Speed reduction signs.' },
    { id: 'macs-point', name: 'Mount Buffalo Tourist Rd near Macs Point Trail', lat: -36.749712, lon: 146.789021, note: '40 km/h and "runners on road" signs.' },
    { id: 'chairlift', name: 'Mount Buffalo Tourist Rd near the chairlift access', lat: -36.761371, lon: 146.790734, note: '40 km/h and "runners on road" signs.' },
    { id: 'cresta-road', name: 'Mount Buffalo Tourist Rd, Cresta Valley', lat: -36.764208, lon: 146.785668, note: '40 km/h and "runners on road" signs. More cones on the road section to Cresta (runners on the right).' },
    { id: 'the-horn', name: 'The Horn', lat: -36.775605, lon: 146.76433, note: '40 km/h and "runners on road" signs.' },
    { id: 'lake-catani', name: 'Mount Buffalo Rd, Lake Catani', lat: -36.73575, lon: 146.80486, note: 'Saturday: speed reduction signs for the 100k crossing.' },
    { id: 'cobden', name: 'Cobden St', lat: -36.7315517, lon: 146.9651975, note: '"Runners crossing" speed reduction signs.' },
    { id: 'deacon-n', name: 'Deacon Ave northbound', lat: -36.7335037, lon: 146.9636551, note: '"Runners on road" speed reduction signs.' },
    { id: 'deacon', name: 'Deacon Ave', lat: -36.7360728, lon: 146.9628764, note: '"Runners on road" signs.' },
    { id: 'park-st', name: 'Park St eastbound', lat: -36.7322402, lon: 146.9633171, note: '"Runners on road" speed reduction signs.' },
    { id: 'coronation-w', name: 'Coronation Ave westbound', lat: -36.732812, lon: 146.9643953, note: '"Runners on road" speed reduction signs.' },
    { id: 'cobden-e', name: 'Cobden St eastbound', lat: -36.7308431, lon: 146.9638183, note: '"Runners on road" speed reduction signs.' },
    { id: 'hawthorn', name: 'Hawthorn Ln', lat: -36.7319352, lon: 146.9679291, note: '"Runners crossing" speed reduction signs.' },
    { id: 'pioneer-cobden', name: 'Pioneer Park, Cobden St', lat: -36.7358943, lon: 146.9697558, note: '"Event in progress" signs.' },
    { id: 'pioneer-coronation', name: 'Pioneer Park, Coronation Ave', lat: -36.7389175, lon: 146.9704872, note: '"Event in progress" signs.' },
    { id: 'mystic-ln', name: 'Mystic Ln', lat: -36.7445894, lon: 146.9710285, note: '40 km/h and "runners on road" signs.' },
    { id: 'mystic-coronation', name: 'Mystic Ln x Coronation Ave', lat: -36.7413058, lon: 146.9743527, note: '40 km/h and "runners on road" signs.' }
  ]
};
