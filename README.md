# Umpire Scorecard

A phone app that replaces the paper and pencil an on-field cricket umpire carries. It tracks who bowled which overs, the score after each over, and when each wicket fell.

It is not a full scorebook: there are no batter statistics or ball-by-ball records, and nothing is published live.

<img src="docs/scorecard.png" alt="Scorecard screen showing 9 for 1 in 1.3 of 10 overs, the time since the last wicket, the over grid, a bowler's overs and the fall of wickets" width="300">

## Contents

- [Features](#features)
- [Using the app](#using-the-app)
- [Setup](#setup)
- [Running it](#running-it)
- [Installing on an iPhone](#installing-on-an-iphone)
- [Project layout](#project-layout)
- [How it works](#how-it-works)
- [Testing](#testing)
- [Known limits](#known-limits)
- [Troubleshooting](#troubleshooting)

## Features

- **Any match length.** Set the overs per innings, and change them mid-match if play is shortened.
- **Bowler limits.** The maximum per bowler defaults to a fifth of the overs, rounded up, and can be changed.
- **Overs by bowler.** See how many bowlers were used, which overs each bowled and the runs from each.
- **Fall of wickets.** Each wicket records the score, over, ball and time, plus the minutes since the previous one. A timer shows how long ago the last wicket fell.
- **Match times.** Record the start, finish and any number of breaks with one tap, then edit them if needed.
- **Warnings, not blocks.** The app flags entries that look wrong, but the umpire can always save them.
- **Undo and editing.** Undo recent changes, or tap an over, wicket, bowler or time to correct it.
- **Works offline.** Matches are saved on the phone after every change. There are no accounts and no server.
- **Sharing.** Send the scorecard as text through the phone's share menu.

## Using the app

1. Tap **New match**. Enter the teams, date, overs and toss.
2. Tap **Record start** when play begins.
3. After each over, tap **End over**. Enter the team's total score and choose the bowler. For a new bowler, type a name or number and tap **Add**.
4. When a wicket falls, tap **Wicket** straight away. The time is taken when you tap, so you can fill in the score and ball afterwards.
5. Use the tabs at the top to switch innings.
6. Tap **Record finish** at the end of the innings, and **Share** to send the scorecard.

| To do this | Do this |
|---|---|
| Correct an over, wicket or bowler | Tap it on the scorecard |
| Record an over cut short | Choose fewer than 6 under **Balls bowled**; use **Finish over** if play resumes |
| Shorten the match | Tap **Change overs**. Changing the first innings also changes the second, unless it has begun |
| Fix the teams, date or toss | Tap **Details**. Correcting the toss also swaps who bats first |

The app warns you when:

- a bowler goes over their limit
- a bowler bowls consecutive overs
- the score is lower than an earlier one, or higher than a later one
- a wicket is out of order

## Setup

You need:

- Node 22.13 or later in the 22 series, or 24.3 or later in the 24 series
- for iPhone builds: a Mac with Xcode, and [CocoaPods](https://cocoapods.org) (`brew install cocoapods`)

```bash
git clone https://github.com/KanishkHari/umpire-scorecard.git
cd umpire-scorecard
npm install
```

The `ios` folder is generated, so it is not in the repo. Create it with:

```bash
npx expo prebuild --platform ios
```

**Do not keep changes only in the `ios` folder.** It is ignored by Git and can be regenerated at any time. Put native settings in `app.json` instead.

## Running it

### In the simulator

Build the app, install it in the simulator and start the development server:

```bash
npm run ios
```

After that first build, you only need the server. Edits to the code then appear in the app as you save:

```bash
npx expo start
```

### From Xcode

Start the server with `npx expo start`, then open the workspace, not the `.xcodeproj`:

```bash
open ios/UmpireScorecard.xcworkspace
```

Choose a simulator or phone at the top of the window and press ▶.

## Installing on an iPhone

This installs a standalone version that works without your Mac. The iPhone needs iOS 17 or later.

1. Add your Apple ID in Xcode's settings.
2. If you are not using the original developer's Apple account, change `appleTeamId` in `app.json` to your own team. You may also need a different `bundleIdentifier`. Then run `npx expo prebuild --platform ios` again.
3. Connect the iPhone by cable, unlock it and tap **Trust**.
4. On the iPhone, turn on **Settings → Privacy & Security → Developer Mode**.
5. In Xcode, choose **Product → Scheme → Edit Scheme → Run** and set **Build Configuration** to **Release**.
6. Choose your iPhone at the top of the window and press ▶.
7. If the phone blocks the app, go to **Settings → General → VPN & Device Management**, tap your Apple ID and choose **Trust**.

With a free Apple account, the app stops opening after 7 days. Install it again over the top to renew it. **Do not delete the app first: that deletes your saved matches.**

## Project layout

| File | What it does |
|---|---|
| `App.tsx` | Match list, moving between screens, saving and loading |
| `src/Setup.tsx` | Form for a new match, also used to edit match details |
| `src/Scorecard.tsx` | The scorecard, and the sheets for overs, wickets, bowlers and limits |
| `src/scoring.ts` | Match data types and all scoring rules, with no user interface code |
| `src/ui.tsx` | Shared buttons, fields, time pickers and colours |
| `src/scoring.test.mjs` | Tests for `scoring.ts` |
| `app.json` | App name, icons, app ID and native settings |

Built with [Expo](https://docs.expo.dev) SDK 58, React Native and TypeScript.

## How it works

### Data

Each match is saved as JSON under the key `match:<id>`, using `expo-sqlite`'s key-value store. All times are epoch milliseconds.

```jsonc
{
  "id": "1767000000000",
  "teams": ["Reds", "Blues"],
  "date": 1767000000000,
  "tossWonBy": 0,             // index into teams
  "elected": "bat",           // or "bowl"
  "innings": [
    {
      "batting": 0,           // index into teams
      "maxOvers": 20,
      "maxPerBowler": 4,
      "bowlers": ["Khan", "Patel"],
      "overs": [{ "bowler": 0, "total": 7, "balls": 6 }],
      "wickets": [{ "score": 9, "over": 1, "ball": 3, "time": 1767000600000 }],
      "start": 1767000000000, // null until recorded
      "finish": null,
      "breaks": [{ "start": 1767001800000, "end": null }]
    }
    // the second innings has the same structure
  ]
}
```

- `overs[].total` is the **team's score when the over ended**, not the runs from that over.
- `overs[].balls` below 6 means a part over.
- `wickets[].over` counts **completed** overs, so `over: 1, ball: 3` is shown as 1.3.

Matches already on people's phones use this structure. If you change it, make sure the app can still open older matches.

### Calculated values

These are worked out from the data and never stored:

- **Runs in an over:** its total minus the previous over's total. Byes, penalties and other extras in that over are included, so this is not a bowler's official figure.
- **Score and overs bowled:** taken from the latest over or wicket, whichever is further on.
- **Suggested bowler:** whoever bowled the over before last, if they have overs left.
- **Minutes between wickets:** the difference between the displayed times, ignoring seconds. Breaks are not subtracted.

## Testing

```bash
npm test
```

```bash
npm run typecheck
```

The tests cover the scoring rules. The screens have no automated tests, so check changes to them in the simulator.

## Known limits

- Matches exist only on the phone. There is no backup, so deleting the app or losing the phone loses them.
- An over has one bowler, so an over shared after an injury cannot be split.
- Undo history clears when you leave the scorecard.
- The wicket timer does not sound an alert, because time limits vary between competitions.
- Android has not been tested. The code is meant to support it, but nobody has run it there yet.
- The app icon is still Expo's default.

## Troubleshooting

**"Could not connect to development server"**
Run `npx expo start` in the project folder, then reopen the app. The Release version does not need the server.

**`ConfigError: The expected package.json path … does not exist`**
The command was run outside the project folder. Use `cd` to go there first.

**`Sandbox: bash deny file-write-create` when building**
Xcode's "Update to recommended settings" turns on a setting that blocks the build scripts. In the project's **Build Settings**, set **User Script Sandboxing** to **No**, and decline that prompt in future.

**The app is installed but will not open**
Trust the developer on the phone (step 7 of [Installing on an iPhone](#installing-on-an-iphone)). If it used to work, the 7-day limit has probably passed, so install it again.
