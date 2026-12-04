# Build log and next steps

What's built on the shared core so far, and what's next. The scope is [SCOPE.md](SCOPE.md).

## Done (24 November 2026)

- **Seeded from Running Wild** (build 7), with the GPT100's runner and crew app put back (`runner.html`, Track tab, crew drives, Help tab).
- **Its own storage.** Every saved setting and cache starts `st`, since the app shares `singletrackevents.github.io` with the live GPT100 and Running Wild apps and must never touch theirs.
- **Event packs.** Everything event-specific now lives in `events/<id>/` (courses, races, posts, weather settings, runner info, logos, saved topo map). `events/events.js` lists the events; `js/event.js` picks one (`?event=<id>`, else the phone's last pick, else the event on now or next) and loads its pack. Each event's saved offline map is its own.
- **Offline.** Events marked `precache` are saved whole when the app installs (checked: all 22 Buffalo files land in the cache). Any other event is saved whole once a page for it has been opened with signal (each page tells the service worker its event), and is saved again by each new build, so an update doesn't take it away. Until 1 December 2026 (build 32) it was only saved on the second visit with signal, so Mt Buller broke with no signal after one visit.
- **Two event packs.** `buller-2026` (the Running Wild tracking test, moved as it was) and `buffalo-2027`.
- **Buffalo 2027 pack** (`python3 tools/events/buffalo/build.py`, then `node tools/events/buffalo/safety-cards.mjs`): the 100k as the main course with its 10 aid station passes, the 42k, 20k, 10k and 5k, every race and cut-off from the BSF_2027 course details sheet, the Grand Slam and Ultra Slam as stage races (each stage on its own course), drop bags, relay changeovers and pacers, the plateau cloud zone, the race schedule, the English Help tab and the logos. Every aid station sits within 0.2 km of the sheet's km.
- **Fixes on the way:** the field app crashed for an event with no Safety Officer posts yet; the admin page crashed for any event without the GPT100's three bases.
- **Checks:** `node tools/smoke.mjs <event>` opens every page in a real browser and lists errors. All five pages pass for both events.

## Done (2 December 2026): one app to install, not one per event

- **Two apps, each for every event**: **SingleTrack** (runners and crews, `runner.html`, `manifest-app.webmanifest`) and **SingleTrack Staff** (`staff.html`, `manifest-staff.webmanifest`). Icons in `icons/`, made by `node tools/app_icons.mjs` from the SingleTrack Events logo (`icons/singletrack-white.svg`).
- **Staff app start** (`staff.html`): asks once, "On the course" (Field) or "Event HQ", then opens whichever the phone used last. The event menu in the header has the way across to the other one.
- **Event suggested, not forced**: with nothing picked on the phone (or the last pick more than 3 days over), the app opens the event on now or next with a bar under the header: "Showing Mt Buller SkyRun, 6 Dec 2026. Not your event? Change / OK". Links with `?event=` skip it.
- **Old installs still open.** `events/<id>/manifest-*.webmanifest` stay, so a phone that installed "Buller Field" before this keeps working. New installs get the SingleTrack apps.

## Done (2 December 2026, later): build 38

- **Changing event is out of the way.** No event button in the header. A quiet line at the bottom of the Home tab only (Find on Event HQ) ("Mt Buller SkyRun, 6 Dec 2026 · Change event", and on staff pages the way across to Field or Event HQ), then the list, then "Switch to ...?" to confirm, with a warning if the current event is on now.
- **From the web page to the app** (`js/install.js`). The iPhone install steps end with **I've added it**; Android tells the page itself. Then a screen shows the app's own icon: leave the browser, find this icon, tap it. Back in the browser later, a bar says the app is on the phone and to open it from there.
- **Each event in its own colours** (`theme` in `events/events.js`). Running Wild events take the Running Wild logo's green and cream; Buffalo takes its logo's charcoal and green.
- **QR codes for Buller** in `docs/qr/` (made with `tools/qr.py`).

## Done (2 December 2026, later): build 40

- **Each app covers only its own pages.** With both apps covering the whole site, Android opened the runner link inside an installed Staff app. Now SingleTrack covers `runner.html` and SingleTrack Staff covers the pages starting `staff`: `staff-hq.html` (was `index.html`), `staff-field.html` (was `field.html`), `staff-map.html` and `staff-admin.html`. The old addresses forward, with `?event=` and `#`, so printed QR codes, the codes doc and apps installed before the change still open.
- A phone that already has ST Staff installed picks up the change when Chrome next updates the app (it checks about once a day). To fix it straight away, remove ST Staff from the home screen and add it again.

## Done (2 December 2026, later): build 41

- **Event HQ unlocks for Buller again.** The right password was taken by the Worker, then the app fell over because Buller has no Safety Officer posts (build 34), so every unlock said "Couldn't check the password". An event with no medical plan and no posts now gets an empty plan: the password opens Control, and the phone stays unlocked after a restart.
- **A failed unlock says why**: no internet on the device, the server can't be reached, the server won't take requests from this page, a character the app can't send, or the server's own error with its code. "That password didn't work" still only means a wrong password.

## Done (2 December 2026, later): build 42

- **Buller's weather is this repository's.** The Buller pack still read the Running Wild repository's weather, which stopped updating on 1 December. It now reads `weather-data/buller-2026/` from this repository's own weather watch (same files, same layout).
- **The inReach line says what's true.** Outside race weekend the Control board said the Garmin password wasn't set up, when the Worker only reads MapShare from the day before the race. The Worker now says whether the password is set (`garmin.set`; needs the Worker redeployed), and the board tells the two apart.

## Done (2 December 2026, later): build 43

- **No flash of every tab.** The staff pages showed all their tabs (Medical, Risk, Log) for a moment before hiding the ones the event doesn't use. They now stay invisible (`html.st-ready`, css/app.css) until js/event.js has hidden the others, which it does as soon as it runs.
- **The weather watch is started by the Worker.** `singletrack-live` has its `GITHUB_TOKEN` secret, so it starts the watch when GitHub skips the scheduled runs (first run it started: 2 December, 2:20 pm). The token expires (set to after Buffalo): make a new one and replace the secret before then.

## Done (2 December 2026, later): build 44

- **The event line is only on the Home tab.** Pages without a Home tab (the map, the staff launcher) had it dropped into the page; the map showed it alone in its side panel.

## Done (2 December 2026, later): build 45

- **"On your home screen" can be wrong, and now says so.** The phone remembers that an app was added but can't see it being removed, so after an uninstall the page kept saying the app was on the home screen. The bar now has "Not there? Install it again", and on Android Chrome offering to install the app (`beforeinstallprompt`) clears the note, since Chrome only offers an app that isn't installed.

## Done (2 December 2026, later): build 46

- **No teal strip under the app.** Android paints the strip under an installed app in the manifest's colours, which the page can't change, so the SingleTrack app showed SingleTrack teal under every event's dark header. Its manifest colours are now charcoal, like ST Staff's (the icon stays teal). Phones already installed pick it up when Chrome next updates the app.

## Done (3 December 2026): build 47

- **Chip timing at Mt Buller.** Living It Live's RaceResult list (Toph, 3 December) is read through the Worker's `/timing/` relay, with the secret `TIMING_URL_BULLER_2026` on `singletrack-live`. Checked through the relay: 215 runners in the 45K, 36K, 22K, 5K and 2K contests. The timing points (StirlingOut, StirlingBack, Mirrimbah, Village.ToD, Announcer) are set at their km on each course in `tracking.chipPoints`. The 5km and 2km have no course in the app, so their runners aren't placed.
- **A timing point can sit at a different km on each course,** or on one course only (`tracking.chipPoints` with a km for each race, `tools/TIMING.md`).
- **Each race's own course for the chips** when the course is named on the race rather than the stage (Buller). Before this, the 36km and 22km runners were placed on the 45km.
- **"9 & Under" age groups** show as under 10.

## Done (3 December 2026, later): build 48

- **The 5km and 2km Kids Trail are staff courses at Mt Buller** (`events/buller-2026/courses.js`, from the same lines as the runner and field apps' maps), so the timing chips and the staff map place their runners too. The build script writes them both ways (`tools/events/buller/build.py`). The announcer trackbox is on the 5km's way in, not the 2km's.

## Done (3 December 2026, later): build 49

- **Climb-aware pacing between timing points** (`js/tracking.js`). Where a runner most likely is, and when they're due at the next timing point, now allows for the climbs on every course with a race in `races.js` that has no pacing table of its own: Mt Buller's 36km, 22km, 5km and 2km, and Buffalo's 42k, 20k and 10k. Before this they used flat speeds (10 km/h fastest, 4 km/h slowest). Effort is the km plus 1 km for every 100 m climbed. The fastest runner follows the race's first-runner times, spread by effort; the slowest the cut-offs, never slower than a steady walk. At Mt Buller (`tracking.paceFromClimb`) the 45km is on it too, and only the first finish time is used, as the first-runner times in `races.js` are an even spread by km. On the 45km and 36km the first runner now reaches Mirimbah about 25 minutes earlier than the even spread said (mostly downhill from Mt Stirling) and loses it on the Northside Express climb.
- **Overdue against each race's own cut-offs** on those courses, as the main race already was.

## Done (3 December 2026, later): build 50

- **Climb-aware pacing for every event** but the GPT100 (`js/tracking.js`), on every course with a race in `races.js`, the main course too. Nothing to set up for a new event: first-runner times that are only an even spread by km are spotted and only the start and finish are used, so `tracking.paceFromClimb` (build 49) is gone. Buffalo's 100k is on it now too, between the course sheet's first-runner times and cut-offs.
- **Fitted splits on every race**, not only the main one: when a runner is due at their next timing point comes from last year's fit wherever the event's `splits.js` has their race.
- **Next year's splits from this year's chip times** (`tools/fit_splits.mjs`): for every race, the share of a finisher's time used to reach each timing point, fitted to finish time, written to next year's pack. Tried on a made-up Buller field from the real start list: the median error at a timing point from a runner's finish time fell from about 2.5 minutes (even spread by km) to under 1. `tools/archive_race.mjs --event` downloads an event's race archive from the shared Worker. Both are now steps in "After an event" (`tools/SINGLETRACK_WORKER.md`).

## Done (3 December 2026, later): build 51

- **Name the sweeps' inReach units on Control.** In Settings, under Sweeps' Garmin inReach, each unit the Worker has heard from gets a race (from the event's courses) and an optional note, such as "Back sweep". The map, the Crew list and the nearest-crew lines then show "45km · Back sweep", with the device's own name underneath. The names are kept on the Worker (`unit_tags` in the event's settings, set with `/rc/settings`), so every Control screen sees them, and each change goes in the Control log. A unit can be named once it has sent a point, so turn tracking on for a minute before the race.

## Done (4 December 2026): build 52

- **Mt Buller road access points.** Five more places a vehicle can reach the course, from the 2025 Risk Assessment (Annex 1, vehicle access) and every road and track in OpenStreetMap within 150 m of the five courses: Corn Hill Road car park (45km km 1.4), Howqua Gap on Circuit Road (km 4.2), Craig's Hut car park (km 12.8), the Circuit Road crossing at River Spur (km 21.3) and the Mt Buller summit car park (km 40.7). Each has a note on the road in (sealed, gravel or 4WD, and when it's open) and a stored what3words. The 36km, 22km and 5km pick them up where they pass within 60 m. Mt Stirling is marked gated (locked gates on Howqua Gap Trail near the summit) and Mirimbah notes the Mt Buller Road crossing. `tools/events/buller/build.py` keeps them on a rebuild.
- **Drive times from Mt Buller Village** for every access point (`tools/drive_routes.py`, Valhalla), so Find gives the nearest way out and a team ETA: Corn Hill Road car park 4 min, summit car park 5 min, Howqua Gap 10 min, Circuit Road crossing 15 min, Mirimbah 16 min, Mt Stirling 36 min, Craig's Hut 54 min (the app adds 20%). The response vehicles are 4WD, so these take Corn Hill Road from the village (4WD only, open from late October) rather than the 2WD way through Telephone Box Junction. To check on the pre-race course drive. The same list is in the Emergency Management Plan v1.4, section 06.

## Next, for the shared core

| # | What | Why |
| --- | --- | --- |
| 1 | Event picker on every page | Today an event is picked with `?event=` in the address |
| 2 | Modules switch tabs on and off (`ST.has`) | Buffalo needs Medical and Risk, Running Wild doesn't. The staff app still has Running Wild's three tabs |
| 3 | ~~One Worker for every event~~ Done: `singletrack-live` (tools/SINGLETRACK_WORKER.md). Buffalo's staff password still to set in Cloudflare | |
| 4 | ~~Weather watch per event~~ Done: runs from the default branch once `main` is it | |
| 5 | Setup tools take an event (`tools/*.mjs`, `tools/*.py` still write to `data/`) | So drive times, what3words, tiles and the medical plan can be made for any event |
| 6 | Time zone per event | Times assume Melbourne daylight saving (UTC+11). Fine for Buffalo; the Prom (1 May) is UTC+10 |
| 7 | Neutral names for the data globals (`GPT100_DATA` and the rest) | Tidy-up, once the above is settled |

## Done (24 November 2026, later)

- **Per-event branding**: names, logos and the control room's name come from the event. Nothing in one event's app names another. (Home screen icons and install files were per event too, until 2 December: now one SingleTrack set for every event.)
- **Find** marks the casualty clearly on the map for every event.
- **Event picker** on every page, and tabs switched on per event (`data-module`).
- **Medical log and withdrawals** (docs/MEDICAL_AND_RISK.md, section 7): the field app's Log tab and the staff app's Medical tab, on the Worker's `care` table.

- **Aid Station Manager screen** (scope 4.3), in the field app's **Station** tab:
  - **Sign-in.** Each manager picks their station, then signs in with its code from HQ, and sees only that station.
  - **My station.** Its sessions, and each race passing with its first runner, cut-off countdown, drop bags, relay changes and pacers.
  - **Report in.** Open, update or closed, with stock, staff and crowding and a 2-hour reminder.
  - **Stocktake.** Every 2 hours, each item on the station's pack list (events/buffalo-2027/stock.js, built by tools/events/buffalo/stock.py from the Aid Station Consumptions sheet) as Plenty, Half, Low or Out, count optional. The phone buzzes when one is due.
  - **Runners through** (js/through.js): the share of the session's runners through, per race and pass. Live from the timing mats; until then from the 2026 100k arrival curves (events/buffalo-2027/arrivals.js, fitted by tools/events/buffalo/arrivals.mjs to the 2026 Living It Live GPS tracks) or, for races not tracked in 2026, the race sheet. Stocktake counts are checked against what the rest of the field needs.
  - **Restock runs** from the yard, marked received.
  - **Ask the yard.** Supplies in a tap; the yard answers and HQ sees it.
- **Yard screen** (scope 4.3a): the same tab signed in as Yard. Every station's latest stocktake (Low and Out first, late ones flagged), requests, restock triggers, building and tracking restock runs, and the yard and coolroom stocktake.
  - **Holds.** Confirmed in a tap, and the phone buzzes when one is called.
  - **Withdrawals and handover.** Withdrawals go into the medical log, and a shift handover note is kept.
- **Staff app, Stations tab.**
  - Every station's session and last report, marked **Report overdue** when an open station hasn't reported for 2 hours or hasn't opened 15 minutes into its session.
  - The request queue, with On its way and Done.
  - **Call a hold** at every station or chosen ones, with each station's confirmation, and release it.
  - Each station's runners through, latest stocktake, and the restock runs and yard stocktake.
  - The station codes, and the yard's.
- **Risk tab.** The **Station reports** line is live, and a HOLD decision can be sent to every station.

- **Saved topo map.** The topo map 2 km either side of every Buffalo course, zoom 8 to 15, hosted with the app so phones can save it for use without signal (`node tools/fetch_topo_tiles.mjs buffalo-2027`, which now works per event).
- **Splits fitted to the 2026 field.** From the 2026 Living It Live GPS tracks (`20260328buffalostamp`, the 100k only: 195 tracked starters, 168 finishers), `tools/events/buffalo/arrivals.mjs` fits each checkpoint's share of a finisher's time (events/buffalo-2027/splits.js). The runner app's expected times and HQ's late and overdue flags use it. Predicting the next checkpoint from the one before, it's within 6 minutes for half the 2026 legs and 22 minutes for 90% (the old blend: 9 and 28). The same tracks give the arrival curves for runners through each station.

- **Practice mode for rehearsals.** Open any app with `?demo=1` (3 hours into the 100k, 09:00 Saturday), `?demo=sun09:00` for the 42k or `?demo=fri18:30` for the 10k. A made-up field of 170 runners (`tools/events/buffalo/demo.mjs`: 100k, relay teams, 42k, 20k and 10k, every name invented) runs each race on its own course between its first runner and its cut-offs, with trackers on the 100k, relay and 42k and timing chips on every race. A few runners have something going on (stopped, tracker lost or quiet, off course, withdrawn, missed by a chip reader), and the Control board gets incidents in Buffalo places as the race runs. The Station tab, Log tab and HQ's Stations and Medical tabs work too, on the practice clock, with runners through counted from the practice chips. Everything stays in the browser: nothing reaches the race's database, and practice sign-ins and entries are kept apart from real ones.
- **Drive times and what3words.** Drive times from Bright to every aid station on the 100k (`tools/drive_routes.py` and `apply_drive_routes.py --event buffalo-2027`: OpenStreetMap road routing, Clearspot set to the Aid Station Operation Plan's 30 minutes), so Find gives a team ETA (drive plus walk in). what3words for every access point and all 5,234 points along the four courses (`tools/add_w3w.py` and `add_course_w3w.py --event buffalo-2027`), so the apps give three words with no signal. Rebuilding the courses keeps both.
- **Sweep progress** (scope 4.4, STE-SOP-103). On the field app's Race tab the sweep pair signs in with the team code, picks their race and names their sweep, then taps Section clear at each checkpoint and Finished at the end. From the tracking they see who is still out ahead and anyone behind them (and are asked before clearing a section with someone shown behind it). HQ's Stations tab shows each sweep's progress with the same lists, and every step goes into HQ's log. Works in the practice mode.
- **Traffic posts** (scope 4.4). The road crossings, closures and signs from the Buffalo Traffic Management Plan (the BSF2025 TMP Template, dates moved to 2027, plus the 2027 parking posts at Buckland Valley and Eurobin Creek) in events/buffalo-2027/traffic.js. A layer on every map. On the field app's Race tab a traffic marshal signs in with the team code and picks their post: what to do there, their shifts (one per race passing, from the race sheet), how many runners are still to come from the tracking, and each race's sweep, so they know when they can stand down. HQ's Stations tab lists every staffed post with its races and sweeps. To be checked against the 2027 TMP.
- **Alerts by role.** A phone that signs in to a job (an aid station, the yard, a sweep, a traffic post, the medical log) gets that role's alerts as well as Event HQ's notices: a hold to the stations it covers and its release, a restock run or a request answered to that station, a station's request to the yard, a new runner of concern to every station and the Medical Team, and each sweep step to the traffic posts. HQ's notices can go to one role (aid stations, the yard, sweeps, traffic posts, the Medical Team).
- **Timing for any event.** The timing reader now takes the event's races from its own races.js: "Buffalo Stampede 100k" and "100k Teams Relay" are the 100k, "SkyMarathon 42k" the 42k, and a slam runner is placed on the race their slam runs that day. Second passes read as the way back (Clearspot2In). Splits and cut-offs follow the event's own races. Still to confirm with Living It Live: their contest names and timing column names for 2027.

## Next, for Buffalo (scope section 10, phases 1 to 3)

- Safety Officer and marshal posts, the BSF27 Risk Management Plan triggers, the medical plan once Race Day Medical signs, the race medical number and the mandatory gear lists.
- The patient record (scope 4.5), once Race Day Medical agrees (scope 12, item 1).
- Traffic marshal posts at Buckland Valley Road, Harris Lane and Egglestons Lane (scope 4.4), and push alerts by role.

## Done (1 December 2026): Mt Buller SkyRun ready for Sunday

Race-day setup and checklist: [BULLER_RACE_DAY.md](BULLER_RACE_DAY.md).

- **Buller on the SingleTrack Worker.** Its own database (`singletrack-buller-2026`, bound as `DB_BULLER_2026`) and staff password (`RC_PASSWORD_BULLER_2026`), set up and deployed through the Cloudflare API.
- **Station tab for Running Wild**, kept to what Buller needs (cover.js `parts`): report in, stocktake (the Pack List v1.0 amounts), ask Event HQ, runner pulling out and holds. No yard: requests and stocktakes go to Event HQ.
- **Bib log** at every post in cover.js `bibs` (Howqua Gap, Mt Stirling, Craig's Hut, Mirimbah Park, Northside Express, Finish line): type a bib, Log, Undo. Works with no signal; entries keep the place they were logged. HQ's Stations tab shows each post's count, a bib search and Not home yet. Find and Control read it too.
- **The Margaret test** on the Station tab: runner pulling out under the bib log, plain words, 48 px chips, 15 to 16 px text, a message under each button, Call 000 and sign-out as full buttons.
- **Buller content from the 2026 plans**: runner schedule, gear, aid and help notes, course marking and Event HQ in the help cards. what3words for every access point and along every course.
- **Offline**: Buller saved whole at install (put buffalo-2027 back in sw.js after Sunday).
- **HQ**: holds reach and list every post; Control takes the runner's race; Find searches place names and bibs.
