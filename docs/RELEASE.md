# C9 War Room · Release candidate 1

**Review status** · The [fictional practice site](https://c9-war-room.vercel.app/) and [narrated demo](https://c9-war-room.vercel.app/demo) are live on Vercel. Devpost submission and YouTube publication remain pending. The repository remains private. Human testing is pending. [Issue #5](https://github.com/shahmirerror/c9-war-room/issues/5) stays open through review.

## Draft Devpost copy

**Category 2 · League of Legends · Macro Scouting & Draft Management System**

**Project name** · C9 War Room

**Elevator pitch**<br>
One ban left. What stays open? C9 War Room uses GRID match data to help League of Legends coaches test bans, compare Fearless drafts, and decide what to rehearse.

**Thumbnail** · [Original AI-generated artwork](https://github.com/shahmirerror/c9-war-room/blob/main/assets/devpost.png) · 1536 × 1024. The artwork uses a chess knight and a blocked draft path. No match data or game art was used.

**Opening for the description**<br>
A coach has one ban left. An opponent has shown an unusual answer to the planned opening pick. Is it worth giving another champion back? War Room makes the cost of that trade visible.

**What we built**<br>
War Room is a local pre-match workspace for players and coaches. Pick an opponent, player and opening champion. Check when the opposing team actually locked that player’s champion, inspect the draft order behind a count and spot earlier picks that would distort the answer. Fork before any ban, compare the remaining responses and save a rehearsal assignment. A best-of-three or best-of-five board tracks the cost of each pick across the series.

**Methodology**<br>
The optional licensed pipeline reads local GRID event feeds and metadata, retains final full states, reconciles assignments by player and champion ID, rejects invalid or nonstandard games and verifies all 20 turns. A read-only DuckDB index stores ordered cross-team pairs. The tested scope excludes the target series and games without a known end strictly before the selected UTC cutoff. Team, player, patch, side and game filters narrow the sample. Each eligible game counts once. A later response requires the player’s final champion to have been selected after the trigger. We label small samples, show exclusions and preserve historical counts as availability changes. A pick locks that champion for both sides for the remainder of the series. A ban lasts one game.

The demonstration uses invented scrims and geometric icons. In the Harbor exercise, seven opposing Anchor selections become six later picks once Cove is excluded. Banning Tide removes a pick seen in three of those six examples. Kite and Flint remain available while Amber is released. The decision belongs to the coach. Pick order cannot prove intent, role assignment during the draft or win probability. The project has no endorsement or reported time savings from Cloud9.

**Tooling**<br>
We used JetBrains PyCharm Community 2024.3.5 through its command-line formatter and offline inspection runner during release engineering. We formatted the local launcher, inspected the Python pipeline, API and test code, and used shadowing and possible unbound-variable findings to restructure two browser checks into isolated per-viewport functions. We clarified variable names in the ingestion and art-cache scripts and the release packager. We verified behavior separately with pytest, Ruff, TypeScript and Playwright. Codex assisted with implementation and testing. The client uses React and Next.js. FastAPI serves the client and a local DuckDB database. No model inference is required.

## Evidence for reviewers

- PyCharm build PC-243.26053.29 ran `bin/format.sh -s .idea/codeStyles/Project.xml launch.py` before the final Ruff pass. Its `bin/inspect.sh` runner used [Release.xml](../.idea/inspectionProfiles/Release.xml) on a scratch Python-only copy without data, caches or credentials. Run the same inspection in a fresh local PyCharm project with a configured interpreter. Select the Release profile and inspect the Python directories and launcher.
- The first report flagged ten shadowed-name occurrences and two potentially unbound captures. The latter were default-argument capture patterns, not reproduced runtime crashes. After refactoring, a fresh inspection no longer flagged those original locations. It found a shadowed path in the new packaging helper, which was renamed. The scratch IDE lacked a configured Python SDK, so interpreter and type-hint diagnostics are not a clean type check. No use of WebStorm, Junie or Air is claimed.
- Automated checks are engineering tests. Only [moderated sessions](USABILITY.md) can establish user performance. Report sample sizes, errors and failures alongside any timing claims.

## Release checklist for the owner

1. Review the [rules](https://cloud9.devpost.com/rules), [submission details](https://cloud9.devpost.com/details/submission-specifics) and [event page](https://cloud9.devpost.com/). Verify registration, eligibility, ownership, original contributions and third-party permissions. The posted deadline is **January 12, 2027 at 11:00 a.m. Pacific time (19:00 UTC)**. Target January 11. Judging is scheduled for January 27 through February 3. Recheck dates at submission.
2. Run the synthetic pilot and six sessions. Triage the stop-release conditions in the protocol. Repeat the judge quick start on a second machine. Confirm the build and documentation work without credentials or art. Prepare a fresh profile, test saving and reopening a brief, and verify the app remains local. Never upload participant notes or demo laptop profiles.
3. Review Git history, contributors, notices and branding before changing visibility. The rules require a **public source repository with a detectable open-source license**. The root MIT license covers the original work only. Approve any change of visibility separately. Confirm a signed-out judge can clone the final revision and obtain the release ZIP. Check that GitHub detects MIT.
4. Provide a judge-accessible local build link with run instructions. For a website entry the rules instead require a working demo link. The private workspace preview cannot serve as a judge link. Use only synthetic data for any unrestricted demo. Do not publish the data API.
5. Review the captioned practice recording for accuracy and permissions. The rules require actual footage, public YouTube visibility and a link. Stay under three minutes. No third-party marks, music or content without permission. Enter the approved video URL, public source URL and judge build URL in the submission, add the English description, methodology and truthful tooling explanation above, then review before submitting. The separate bonus workflow story is optional.
6. Preserve the submitted revision and links for judging. Follow the posted restrictions on edits after the deadline. Do not use licensed data after the authorized period or if rights terminate sooner.

## Data and licensing review

The [official starter license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/af2355877299e99b27e247951415e6fb5a40fc82/LICENSE.md) limits use to eligible participants and the hackathon purpose and period. Sections 2–4 limit redistribution, including private repositories. Authorized team members and event judging have specific allowances. Keep the checkout, feeds, generated database, caches and reconstructable extracts out of releases. Only small necessary excerpts are allowed under the submission exception. Outside testers should use the invented cases. The synthetic service uses an in-memory schema, a separate port and a separate plan store. It serves generated crests even when a local art cache exists.

Section 4(c) requires suitable AI service terms and available training/retention opt-outs when processing protected data. The owner must verify applicable settings and past use. The software does not transmit match data to AI services. Sections 6–7 govern termination, ownership and marks. The data license grants no branding rights. Check title and team-name usage and the [Riot legal policy](https://www.riotgames.com/en/legal) before public distribution. Do not assume permission based on the event theme. Riot art is optional and is excluded from the ZIP. No legal clearance is implied.

## Rebuild a local package

From a reviewed clean source checkout with Python, uv, Node and Make installed, run the following commands. Use a new output name each time. Do not build from a working folder containing unpublished notes in docs.

```sh
make web
make test
uv run --frozen python -m tools.package_release ../C9-War-Room-rc1.zip
```

The packager includes source, locked dependencies' manifests, the static export, synthetic worksheet inputs, license notices and an internal SHA-256 manifest. It does not include Python or installed packages. Check the manifest from the extracted folder with `sha256sum -c SHA256SUMS.txt`. Follow the [quick start](../README.md) from that folder. Python packages are fetched on first use. For optional licensed mode, first build the index from your own checkout and launch with `uv run --frozen --no-dev python launch.py --grid`.

## Engineering verification · January 1, 2027

- Local Linux environment, Python 3.12.14, Node 24.22.3 and Chromium. The existing GRID build passed 22 tests, including both fictional scenarios. A separate clean rebuild without the proprietary index passed 18 tests and skipped the four licensed snapshot checks. Ruff, TypeScript and the production export passed. A Starlette TestClient deprecation warning remains.
- Desktop and mobile browser automation covered the tester, draft, pool and synthetic paths. In one automated practice run after five warmups, 50 alternating team selections had a median of 145 ms and a 95th percentile of 265 ms from selection to rendered results in this environment. See [the check](../tests/practice_browser.py). These are render times with synthetic inputs, not task times or human outcomes.
- The 95-second RC1 recording is an edited, captioned capture of the actual local practice interface using scripted interactions. No third-party footage, match feeds, player portraits, music or participant sessions are included. Review before publishing. The demonstration is separate from the source package.

## Narrated website demo

The public cut uses the same 95 seconds of synthetic practice footage. It adds AI-generated English narration, matching on-screen captions, a gold pointer halo, click pulses and a chapter progress bar. The original silent RC1 recording is unchanged. Keep the version of the video named in the [public build instructions](../README.md#public-practice-site) with the deployment artifacts. The public site uses a separate static export with fictional scrims and no GRID service.
