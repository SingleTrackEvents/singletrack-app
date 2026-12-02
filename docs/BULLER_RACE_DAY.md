# Mt Buller SkyRun 2026: the app on race day

Sunday 6 December 2026. The app runs on the SingleTrack Worker (`singletrack-live`, its own Buller database). Event HQ is the control room's name, as the plans call it.

## Links to hand out

- Field app (aid stations, checkpoints, sweeps and the roaming safety 4WD): `https://singletrackevents.github.io/singletrack-app/field.html?event=buller-2026`
- Staff app (Event HQ): `https://singletrackevents.github.io/singletrack-app/?event=buller-2026`
- Runner app: `https://singletrackevents.github.io/singletrack-app/runner.html?event=buller-2026`

Always use the link with `?event=buller-2026`. A phone that last opened Buffalo would otherwise open Buffalo.

## Event HQ, before 07:00 Sunday (or Saturday evening)

1. Open the staff app. Go to **Control**, put your name in the box and unlock with the staff password. The top right shows a green **Live**.
2. The codes below are already set. Check them on **Stations**, then **Show codes**.
3. Write each code on that post's brief sheet. Give each person only their own code. Don't post codes in a WhatsApp group.
4. Don't change codes on race day: a phone with no signal that tries to send with an old code is signed out.
5. Keep the printed start list at HQ. The app has no start list, so a runner nobody logs anywhere won't show in the app.

## Codes

The codes aren't on this page because this site is public. They're in the private Google Doc **MBSR26_AppCodes_2026_v1_0** (shared Buller drive, 07 Operations & Aid Stations), and on the staff app under **Stations**, then **Show codes**. Codes work in capitals or small letters.

| Place | Who | What they see |
| --- | --- | --- |
| Mt Stirling aid station | Aid Station Manager and a bib logger | Bib log, runner pulling out, report in, ask Event HQ, stocktake |
| Mirimbah Park aid station | Aid Station Manager and a bib logger | The same |
| Northside Express | The water point volunteer | Bib log and runner pulling out |
| Finish line | The finish volunteer | Bib log and runner pulling out |
| Craig's Hut gate | Only if a volunteer there can log bibs | Bib log and runner pulling out |
| Howqua Gap Hut | Only if a volunteer there can log bibs | Bib log and runner pulling out |

Station codes go in the **Station** tab. The team code goes in the **Where** tab, under **Show me on the Control map**. Anyone with it (the roaming safety 4WD, sweeps, crew) shows on Event HQ's Control map.

## Every volunteer, on wifi or good signal (Saturday is best)

1. Open the field app link. On iPhone, add it to the home screen first and use the home screen app from then on. It installs as **SingleTrack Staff**. If it asks where you're working, tap **On the course**. (A phone that already has the Buller Field app can keep using it.)
2. Close it and open it once more. The app saves itself for use without signal.
3. Check **Station** is in the bottom bar.
4. **Station**: pick your place, type your name and your code, tap **Sign in**.
5. **Home**: tap **Save map for offline** and wait for the tick (about 7 MB).
6. Turn on flight mode, open the app again, and check the map and the bib log show. Turn flight mode off.
7. Type a test bib, tap **Log**, then tap **Undo** next to it.
8. Charge the phone and take a power bank and the paper bib sheet as a backup.

## On course

- Log every runner's bib as they pass. With no signal the app keeps them and sends them when it can. "Waiting to send" is fine.
- Mt Stirling: 45km runners come through twice (out and back from Craig's Hut). Log them both times. The app says "second time through, keep it".
- Runner pulling out: type the bib, tap the reason, tap **Runner is out**, then confirm.
- Aid Station Managers: tap **We're open** under Report in when set up, then an update every 2 hours, and **We've closed** at pack-down.
- Northside Express after the cut-off: runners are sent to the finish without the summit. Log their bib as normal; don't log them as out.
- A hold: the phone buzzes and a red card shows. Stop runners and tap **We're holding runners**. Wait for Event HQ to release it.
- Don't sign out with entries still to send. If you must, they stay on the phone and send when someone signs in at that place again.

## Event HQ during the day

- Safety: there are no Safety Officer posts. Chad roams in the 4WD. With the field app's **Show me on the Control map** on (with the team code), the 4WD shows on the Control map, as do the sweeps' inReach units from Saturday 06:00.
- **Stations** shows every report, request (tap On its way, then Done), stocktake, withdrawal and hold.
- **Bib log**: each post's count, **Find a bib** for a runner's full history, and **Not home yet**: runners logged on course but not at the finish line and not withdrawn, longest since logged first.
- **Find** answers a bib ("#145") from the bib log, and a place name ("Craig's Hut").
- **Control**: pick the runner's race when you log an incident, so the pin lands on the right course.

## End of day

1. Check **Not home yet** against the start list and the finish sheet, one bib at a time.
2. Aid stations tap **We've closed**.
3. The sweep confirms each post clear by phone or inReach (the app doesn't track the sweep at Buller).

## After the event

Download the incident log from Control, then clear the Buller database as `tools/SINGLETRACK_WORKER.md` says.
