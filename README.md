# C9 War Room

A local League of Legends draft stress tester for the Cloud9 × JetBrains hackathon. Test an opposing pick against the final champion assignments of a particular player. Inspect the earlier locks that were excluded, try a ban and save the preparation decision on your device.

## Judge quick start · RC1

This is a local application with a browser interface. The ZIP includes a prebuilt web client. No account, Node installation, match downloads or paid services are needed for practice. Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and use Python 3.12 or 3.13. Internet access is needed for first-time dependency installation. Extract the ZIP, enter the folder containing `launch.py` and run the following command.

```sh
uv run --frozen --no-dev python launch.py
```

Open [practice mode](http://127.0.0.1:3011). Check the **Practice mode** banner. In a source checkout run `make web` first. Stop with Ctrl+C. If the port is busy, append `--port 3021` and open the printed address. Use a fresh browser profile for each tester. Browser storage is specific to the host and port. Data remains local. If browser storage is blocked, use a normal local browser window and print a copy before closing.

**Two-minute tour.** Harbor faced Anchor seven times in the synthetic fixture. Open the earlier exclusion to see why Cove does not count. Tide accounts for three of six later picks. Under **Fearless draft** lock Amber, click the occupied slot, create a branch and ban Tide. **Compare → Prepare brief** preserves the tradeoff. In **Load replay**, choose the newest Harbor series, G2 and **Fork from this game**. The first game's ten picks are locked for both teams.

- [Usability protocol and answer keys](docs/USABILITY.md) · [Offline observer log](docs/SESSION-LOG.html). Open the HTML locally or visit [the observer page](http://127.0.0.1:3011/observer) while practice mode is running. The ZIP includes two fictional TSV worksheets for baseline tasks.
- [Release review, methodology and submission copy](docs/RELEASE.md)
- [MIT license](LICENSE) covers original project code and documentation. GRID, third-party libraries, trademarks, Riot assets and match data keep their own terms. The ZIP includes third-party notices. Do not redistribute the local data directory.

## Optional licensed GRID mode

Use Python 3.12 or 3.13, [uv](https://docs.astral.sh/uv/), Git, Node 22 or 24 and npm. The examples use Make from the repository root. The equivalent commands are in [Makefile](Makefile).

Eligible participants need their own [official GRID starter checkout](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter). Review its [license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md). Keep that checkout **outside this repository**. If you already have it, skip the clone and pass its root to setup.

```sh
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
git -C ../stl-hackathon-2026-grid-starter sparse-checkout set lol meta
git -C ../stl-hackathon-2026-grid-starter checkout af2355877299e99b27e247951415e6fb5a40fc82
make setup
make art
make run
```

For another dataset location, use `make setup STL_DATA_DIR=/path/to/starter`. The optional `make art` command downloads Riot Data Dragon portraits and splash art to the ignored local cache. Skip it to use text and initials. The art pack is independent of the selected historical patch and may lack a few champions.

Open [the local app](http://127.0.0.1:3010) on the machine running the service. Reuse `make run` after setup. The Next.js client is statically built and served by FastAPI. Rebuild with `make web` after editing the UI. Stop the server before replacing the database. Use `make data` with the same source path to refresh the index.

## Try the FlyQuest example

1. Start with the preset for FlyQuest, Gryffinn and an opposing Vi selection. The cutoff is May 23, 2026 at 20:00 UTC. The target series and later games are excluded.
2. Check how 33 player games narrow to six opposing Vi picks and five later champion locks. Expand the excluded earlier lock to see why Trundle stays out of the denominator. Open a match to check all 20 draft actions.
3. Compare the last three immediate locks with the full sample. Test a Shen ban. Its two historical appearances stay visible even when marked unavailable. A proposed ban changes the planning scenario only.
4. Filter to patch 16.10. One eligible example remains. Reset the example to clear filters. Save the scenario, owner and rehearsal note. Reload and use **Saved plans** to reopen it. The print dialog hides owner and notes unless explicitly included.

This is a retrospective exercise. Neither team picked Vi in the held-out series. The data supports a question to discuss before drafting. It cannot establish intent, causal counter strength or a win probability.

## Scout a champion pool

1. Open [Champion pool](http://127.0.0.1:3010/#pool). Pick a team and player. The cutoff, patch, side, game number and excluded series apply to all final assignments, including games without the trigger. For the FlyQuest preset, Gryffinn played 15 distinct champions in 33 eligible games.
2. Select Shen for its three appearances. Two were among the five later responses to an opposing Vi. Select **Test Shen ban vs Vi** to examine those responses. A proposal in the tester has no effect on the board until committed.
3. Mark **Comfort** or **Avoid** in the table. To add an unobserved champion from the draft catalog, search under **All** and tag it. Coach tags persist locally per team and player, independently of filters. They never add observations, assign roles or block actions.
4. Choose a patch under **By patch** to inspect its leaders. Ties share the same count. **Show all patches** restores the full patch range. The latest five picks list individual historical games.
5. Open the draft and ban Shen. The player pool drops to 14 open champions, while three of four observed answers remain open. The warning distinguishes a ban, an unavailable trigger and an answer already picked by the opponent. No player assignment is inferred from the current draft.

## Try Fearless draft

1. Open [Fearless draft](http://127.0.0.1:3010/#draft). Select BO3 or BO5, map side and first picker before the first ban. Each champion button commits one turn. Use **Undo** to step back.
2. With FlyQuest, Gryffinn and Vi selected, ban Varus first. Select the filled Varus slot, name the branch and choose **Create branch**. Ban Shen instead. **Compare** shows Varus open in the new branch and Shen open in the original. Both use the same five historical responses. Filters above the board scope the evidence. They do not set the draft order.
3. Finish 20 actions and choose a winner to advance. All ten picks become unavailable to both teams for the rest of the series. Bans clear each game. Select **Locked** for the team, game and turn. A clinching win ends the series.
4. To skip data entry, choose **Load replay** for a validated Cloud9 series against the selected opponent before the cutoff. The FlyQuest preset has seven eligible series. Replays are read-only. Choose any game, then any filled slot to fork before that turn. Earlier actions and games carry over. Rebuild the remaining turns and results in the new branch.
5. Select a home pick to test it as the trigger. **Inspect evidence** returns to the tester with the current scope. Its proposed ban is hypothetical until applied on a home ban turn. The board and comparison use committed actions only.
6. Choose **Compare → Prepare brief** to capture the shared game, both branches’ bans, trigger status, player pool depth and open answers. Add an owner and preparation action, then save or print. **Saved plans** reopens the comparison as a fixed snapshot. Editing a branch does not rewrite saved decisions. Owner and notes are excluded from print by default.

The [draft validator](app/api/draft.py) derives turn ownership and action type from the same order used by ingestion. It replays each branch on load and before committing changes. Branch logs autosave in this browser’s local storage by opponent and data revision. Clearing site storage removes them. Saved preparation notes are separate. The champion list is limited to observed GRID actions. The workspace does not infer player roles, patch-specific champion availability or win odds.

## How the index works

- [Ingestion](pipeline/build.py) reads the starter CSV index and streams compact JSONL through Zstandard. It retains the last full game state per feed session, reconciles player assignments by ID, validates order and replaces the local database only after checks pass.
- On the pinned snapshot, 1,741 game rows yield 1,697 valid finished games. Excluding 13 short drafts and two order exceptions leaves 1,682 standard drafts. Each produces 50 directed opposing pick pairs, including earlier locks, for 84,100 rows.
- [The API](app/api/main.py) scopes by team, player and end time with optional patch, game and side filters. A reply means the champion ultimately assigned to that player was selected later. Immediate means exactly one action later. The app suppresses recent sequences below three examples and flags samples under ten.
- The champion catalog covers observed draft actions. Map side and first pick are separate. Role fields in this dataset are empty. Final assignments can include swaps.
- [Browser plans](app/web/app/data.ts) use IndexedDB on the current browser origin. Saving stores the scope and notes, then reopening queries the local snapshot again. Keep the same host and port. Clearing site storage removes plans. Unsaved edits are lost on reset or navigation.

## Verification

```sh
make test
# Optional browser checks, with the local server running
uv run --with playwright playwright install chromium
uv run --with playwright python tests/browser_smoke.py
uv run --with playwright python tests/board_browser.py
uv run --with playwright python tests/pool_browser.py
# Synthetic browser check runs against the practice server on 3011
uv run --with playwright python tests/practice_browser.py
```

The local integration tests require the pinned GRID database. Without that database the synthetic tests run and snapshot regressions are skipped. API documentation is available at [local /docs](http://127.0.0.1:3010/docs).

## Scope and handling

Follow remaining work in [GitHub Issues](https://github.com/shahmirerror/c9-war-room/issues).

Keep the service on loopback. It is an unauthenticated desktop companion. Do not deploy the data API publicly, commit feeds, upload caches or publish reconstructable match extracts. Use data only during the authorized hackathon period and in line with the license. No cloud account or paid AI API is needed to use the app.

Independent hackathon project. League of Legends and game art belong to Riot Games. This project is not endorsed by Riot Games or Cloud9.

## Public practice site

The standalone build uses a browser implementation of the stress tester and Fearless rules. It reads 32 invented games from a generated fixture. The [95-second walkthrough](https://c9-war-room.vercel.app/demo) has an English voice-over, open captions and a highlighted cursor. Saved plans, branches and coaching tags stay in that browser on that origin.

Use Node 24 and the reviewed [narrated practice video](https://c9-war-room.vercel.app/demo.mp4). From a source checkout run the following commands with a fresh output directory.

```sh
WAR_ROOM_MODE=practice uv run --frozen python -m tools.check_demo
WAR_ROOM_MODE=practice uv run --frozen python -m tools.build_demo ../public-practice ../C9-War-Room-Narrated.mp4
python -m http.server 3015 --bind 127.0.0.1 --directory ../public-practice
```

The first check compares browser results with the Python practice API. Set `PRACTICE_URL=http://127.0.0.1:3015` when running the practice browser test against this export. Deploy only the new static directory to Vercel with the Other preset and no build command. Never deploy the source checkout, local API, data, study exports or art cache. The release ZIP continues to use the local Python service.
