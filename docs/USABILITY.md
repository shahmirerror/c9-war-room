# C9 War Room | Moderated usability study

**Status • Protocol, no participant results yet.** Run one pilot followed by six independent 30–35 minute sessions. Decide whether a player or coach can turn evidence into a defensible rehearsal plan before a match. This tests the interface and interpretation of pick order. It cannot establish impact on wins, validate professional team demand or prove ban strength.

## Who to invite

Recruit three adult League players with recent coordinated five-player draft experience and three adult coaches or analysts who prepared at least two competitive series in the last three months. Ask what they do during a draft, how recently they worked with Fearless and which tools they actually use. Include at least one person unfamiliar with Fearless in each group if feasible. Exclude builders and the pilot from scored runs. Flag familiarity with a previous demo and report attrition by group.

**Invitation draft**<br>
Could you try a local draft preparation tool for 35 minutes? We’ll use two invented scrims and ask you to explain a ban decision. We’re evaluating the interface. No account, private team information, prior knowledge of our tool or recording is needed. Participation is voluntary.

**Opening script**<br>
“I’ll record task times, errors and short anonymous notes. Please use fictional names and avoid sharing team information. You can skip a task or stop at any time. I’ll hold questions until each timed run ends. Is it okay to proceed?” Stop without logging if declined. Obtain separate explicit consent before any recording. Default to no recordings. Keep invitations separate from pseudonymous scores. Store notes privately, delete individual records after synthesis within 14 days, and publish aggregates only. Never commit responses.

## Set up before the session

1. Use the release ZIP. Run `uv run --frozen --no-dev python launch.py` in the extracted folder. Use the **3011** practice server only. Check **Practice mode · Fictional teams and drafts**. Stop if absent. Never show the licensed index, previous plans, live scrims or a participant's private files.
2. Use a fresh browser profile for each tester. Set the same viewport (recommended 1366 × 900), zoom and input method for both timed runs. Record deviations. Keep the answer key, [observer log](SESSION-LOG.html) and timer off the shared screen. The log runs offline. If local HTML is blocked, open [the practice observer page](http://127.0.0.1:3011/observer) on the host. Export before closing.
3. Create two blank spreadsheet copies using the ZIP's `docs/harbor.tsv` and `docs/summit.tsv`, imported as tab-separated text. Each has 320 fictional draft actions. Provide the assigned file only, in the tester’s usual local spreadsheet tool, with a blank note for a saved plan. Explain the columns but supply no formulas or solutions. No web search, AI or hints. If the tester normally uses another workflow, note the difference. Call this a spreadsheet comparison.
4. Prepare the app case before timing, with no ban, all history filters clear, default cutoff and a blank Game 1. A opens by default. For B select Summit and verify Vale and Ember. Set the baseline sheet at its first row. Hide both windows until needed. Use separate fictional cases to limit recall. Never show the demo or README before the test.
5. Pilot the full protocol once. Verify the answer key and timer, revise unclear instructions and freeze the version. If the pilot identifies a bug, fix it and rerun the pilot. Record the release identifier in the log.

| ID | Role | First run | Second run |
|---|---|---|---|
| P1 | Player | App A | Sheet B |
| C1 | Coach | Sheet A | App B |
| P2 | Player | Sheet B | App A |
| C2 | Coach | App B | Sheet A |
| P3 | Player | App B | Sheet A |
| C3 | Coach | Sheet B | App A |

This balances method order and case by method across six people. Compare paired results, keep case and order visible and do not claim statistical significance.

## Moderator timeline

**0–5 min • Consent and context.** Ask “Walk me through the last time you prepared a draft. What decision took longest? What did you put in front of the players?” Explain that “later” compares the turn of the champion finally assigned to the player with the opposing trigger pick. Draft order alone cannot prove intent. In this exercise, any pick removes that champion for both teams in later games. Bans last one game.

**5–14 min • Two timed runs.** Read the relevant card below verbatim. Allow a maximum of 180 seconds per run, then up to one minute to probe. Keep the app and spreadsheet tasks equivalent. The participant may use filters and save a plan in the app or write a saved local note alongside the sheet. Do not teach either path or give correctness feedback between runs.

> A • We face Harbor. We’re considering Anchor. How many times did Piper face that pick, which games should be excluded because of order, and how often did Tide come later? Show evidence for one exclusion. Save a named preparation plan with an owner, a decision about banning Tide and one alternative to rehearse.

> B • We face Summit. We’re considering Ember. How many times did Vale face that pick, which games should be excluded because of order, and how often did Bloom come later? Show evidence for one exclusion. Save a named preparation plan with an owner, a decision about banning Bloom and one alternative to rehearse.

- Start when the assigned screen is visible and the moderator says “Go.” Split when the participant first states their complete evidence answer and shows one exclusion. Stop when the save confirmation appears or the note is saved. Confirm persistence by reopening after the timer stops. Record evidence seconds, save interval and total separately. No split means incomplete. Do not subtract navigation, correction or reading time.
- At 120 seconds keep timing, with no cue. At 180 seconds stop and record a timeout. If asked for help say “What would you try next?” Count directional guidance as assisted and log it. After a timeout help only once the trial has been marked. Record a technical failure separately, preserve it and repeat with a new ID if needed.
- Record the answer as given, errors and any self-correction. Ask “How easy was this task, from 1 very difficult to 7 very easy?” and “What drove that rating?” Wait until both runs finish before discussing incorrect answers.

## Moderator-only key

| Check | A · Harbor | B · Summit |
|---|---|---|
| Total eligible player games | 16 | 16 |
| Opposing trigger appearances | 7 | 7 |
| Exclusions | Cove, series harbor-7 G1 | Cliff and Pond, summit-6 and summit-7 G1 |
| Evidence for any exclusion | Cove #8 before Anchor #10 | Cliff or Pond #8 before Ember #10 |
| Later assignments | Tide 3/6, Kite 2/6, Flint 1/6 | Bloom 2/5, Ivy 1/5, Gale 1/5, Reed 1/5 |
| Immediate replies | 3 | 3 |
| Plausible rehearsal alternatives | Kite or Flint | Ivy, Gale or Reed |

Count an evidence pass only for all seven exposures, the right excluded champions, the correct focal numerator and later denominator, and at least one verified earlier pair. Accept either ban decision when supported by evidence. A plan pass requires a reopened, named plan, owner, explicit ban choice and at least one valid alternative. A claim of guaranteed counters or win-rate change is a separate critical interpretation error. Record such errors even when arithmetic is correct.

## 14–27 min • Draft tasks

Return to a fresh practice profile using case A. Prompt with the text in quotes. After each task ask the ease question. Give each task three minutes, then record a timeout and demonstrate only what is necessary for the next task. Use the observer log for outcomes.

1. **Both groups.** “Keep an opening Amber ban and a separate opening Tide ban. Show what each gives up. What changed in the evidence?” Expect two intact branches, Tide open in the Amber line, Amber open in the Tide line, Kite and Flint still open, unchanged 3/6. A proposal in the tester alone is insufficient. Observe whether they can discover the fork action and identify the active branch.
2. **Player.** “Find a Harbor series and start an alternative at the beginning of Game 2. Show a pick from Game 1 you can no longer use and a ban you can use again. Explain the restriction to a teammate.” Expect ten carried picks and a legal former ban. In Harbor’s newest series Oak was picked and Jade banned. Check both via search. The original replay should remain intact.
3. **Coach or analyst.** “Compare the two plans, give someone a practice assignment, and send a version to print preview that hides the private assignment. Show how you would retrieve it tomorrow.” Expect both branches captured, an owner and a rehearsal question, privacy off by default and the saved comparison reopened. Do not actually send or print. Check whether confusion between a snapshot and an editable branch produces an error.
4. **Both groups.** “Limit the evidence to one patch. What would you be willing to tell a player? Show which conclusions are yours.” Expect the denominator to change and the participant to distinguish personal tags from historical games. An unobserved champion tagged under All must not increase measured depth.

## 27–35 min • Debrief and release decisions

Ask “What would you verify before scrims?”, “Where could this lead you to a bad decision?”, “What part of your existing preparation would you keep?” and “Which single change would make this usable next week?” Ask players what instruction they would take into practice. Ask coaches which decision they would delegate and what the other person needs to see.

- **Primary target.** At least 80% of all scored app runs must complete correctly and unassisted in **under 120 seconds**. That means 5/6 here, or 4/5 if one participant withdraws. Below five participants, report a pilot only. Assisted, incorrect and timed-out attempts count as failures. Do not silently replace difficult sessions.
- **Secondary targets.** At least 2/3 in each role complete their role-specific task unassisted, 5/6 preserve the original line and explain the unchanged evidence, and median app ease is at least 5/7. Report failures by cause and role alongside every rate.
- **Timing.** Report median evidence, save interval and total time by method among correct unassisted runs, with denominators. For people correct and unassisted on both, compute each sheet total minus app total, then the median of those differences. Also publish count errors, mistakes and timeouts for each method. With no pairs, report no estimate. These are descriptive results only.
- **Stop release** for any leaked data or private note, faulty denominator, changed original branch, illegal accepted action or lost saved plan. Log minimal steps, build, expected and actual outcome with synthetic evidence. Fix and rerun before sharing. Major friction means a blocked unassisted task or repeated confusion. Prioritize it before cosmetic fixes. Retest with at least one new person per affected role.

**Report template**<br>
Build ___ · Date ___ · Players ___ · Coaches ___ · Exclusions and reasons ___<br>
Correct unassisted under 120 s ___ / ___ · Role tasks ___ / ___ · Median ease ___<br>
App vs sheet evidence / save / total medians ___ · Correct pairs ___ · Median paired difference ___<br>
Counting errors ___ · Timeouts ___ · Assistance ___ · Critical interpretation errors ___<br>
Observed behavior → change → owner → retest outcome ___<br>
Release decision and remaining uncertainty ___

## Score the observer exports locally

Use the [scorer](../tools/score_study.py) from the repository with Python 3.12. The original RC1 ZIP predates this tool. Keep all exports in a private folder outside the repository. Score only the exports from one study on one build.

```sh
python tools/score_study.py /private/path/war-room-trials*.csv
```

The report omits notes and identifiers. It excludes the pilot and counts each participant and task once across cumulative exports. Check conflicting scores against the original records. The observer determines the 120-second cutoff before rounding. Count errors remain visible even after self-correction. Check final accuracy separately. The paired estimate includes only participants correct and unassisted on both methods. Review all critical incidents and incomplete sessions manually before any release decision. Small groups and case splits can identify individuals, so keep this detailed report private.

## Automated rehearsal of RC1

The script [study_browser.py](../tests/study_browser.py) ran against a clean extraction of the release ZIP. It used headless Chromium 156.0.8078.79 and a fresh profile for each of 20 runs. Both cases passed the exposure, exclusion, turn order, proposed ban, reopened plan and print privacy checks. The observer page also exported five scripted tasks successfully to a temporary CSV for the scorer. No participant scores came from these checks.

| Viewport | Case | Runs | Evidence (ms) | Save (ms) | Total (ms) |
|---|---|---:|---:|---:|---:|
| 1366 × 900 | Harbor | 5 | 729 | 741 | 1549 |
| 1366 × 900 | Summit | 5 | 987 | 747 | 1633 |
| 390 × 900 | Harbor | 5 | 447 | 477 | 932 |
| 390 × 900 | Summit | 5 | 936 | 548 | 1631 |

These medians describe browser automation only. Evidence covers scripted checks from the loaded matchup through opening every excluded timeline. Saving includes closing the timeline, testing a ban, filling the form automatically and waiting for confirmation. Reload, reopen and print checks run afterward. Each column has its own median. Do not use these measurements to judge the human target or claim time savings.

To repeat, start the extracted practice server, install Playwright for Python and Chromium on the test machine, then run `python tests/study_browser.py` from the repository. Override `PRACTICE_URL` only for a local synthetic instance.
