# Umpire Scorecard

A phone app that replaces the paper and pencil an on-field cricket umpire carries. Tap what happens on each ball, and the app keeps the score, the over, the batters, the bowlers and the fall of wickets.

Nothing is published live: matches stay on the phone unless you share them.

<img src="docs/scorecard.png" alt="Scoring screen showing 18 for 2 in 1.1 of 2 overs, the time since the last wicket, both batters, the bowler, the balls of the over and the scoring pad" width="300">

## Contents

- [Features](#features)
- [Using the app](#using-the-app)
- [Setup](#setup)
- [Running it](#running-it)
- [Installing on an iPhone](#installing-on-an-iphone)
- [Installing on an Android phone](#installing-on-an-android-phone)
- [Project layout](#project-layout)
- [How it works](#how-it-works)
- [Testing](#testing)
- [Known limits](#known-limits)
- [Troubleshooting](#troubleshooting)

## Features

- **Ball by ball.** One tap per ball. The total, the balls left in the over, the batters and the bowler all update at once.
- **Vibration.** The scoring buttons feel different, so you can tell them apart without looking: a firm tap for a ball recorded, a light tick when there is more to choose, and separate patterns for **Out**, **End over** and **Undo**.
- **Extras.** Wides and no balls add a run and extend the over. Byes and leg byes count as balls but are not charged to the bowler.
- **Free hits.** A reminder appears after a no ball and stays through any wides or further no balls. Only the dismissals allowed on a free hit are offered. It can be switched off for a match.
- **Wickets.** Record how each batter was out, the fielder and any completed runs. The time is taken when you tap **Out**, and a timer shows how long ago the last wicket fell.
- **Batters and bowlers.** The app follows the strike, and keeps runs and balls for batters and overs, maidens, runs and wickets for bowlers.
- **The less common things.** 5-run penalties to either side, batters retiring or timed out, and two bowlers sharing an over.
- **Any match length.** Set the overs per innings, and change them mid-match if play is shortened. The maximum per bowler defaults to a fifth of the overs, rounded up.
- **Match times.** The start is recorded on the first ball. Record the finish and any breaks with one tap, and edit any of them. Each break can have a reason, such as rain or drinks.
- **Dark mode.** Follows the phone, or choose **Light** or **Dark** under **Appearance** at the bottom of the match list.
- **Undo and corrections.** Undo recent changes, or tap any over to change, add or delete a ball. Later totals update themselves.
- **Warnings, not blocks.** The app flags a bowler over their limit or bowling consecutive overs, but the umpire decides.
- **Works offline.** Matches are saved on the phone after every change. There are no accounts and no server.
- **Export and import.** **Export all** saves every match to one file. On iPhone you choose where to send it, and on Android you choose a folder on the phone. **Import** adds the matches from that file, and asks before replacing any that differ. A damaged file is refused as a whole. If a saved match cannot be read, the app still opens and says so.
- **Sharing.** Send the scorecard as text through the phone's share menu.

## Using the app

1. Tap **New match**. Enter the teams, date, overs, toss and whether free hits apply.
2. Enter the two batters and the bowler. Type a name or number, or tap **Add** to use "Batter 1", "Bowler 1" and so on. You can rename them later on the **Card** tab.
3. After each ball, tap what happened. For an extra, tap **Wide**, **No ball**, **Byes** or **Leg byes**, then the runs.
4. When a wicket falls, tap **Out** straight away, because that sets the time. Then choose how.
5. After six legal balls, **End over** turns green. Tap it, then choose the next bowler.
6. At the end of the innings, open the **Card** tab and tap **Record finish**. Use the tabs at the top to switch innings.

How each ball counts:

| Ball | Added to the score | Counts as one of six | Charged to the bowler |
|---|---|---|---|
| Dot or runs | The runs | Yes | Yes |
| Wide | 1, plus any runs | No | Yes |
| No ball | 1, plus any runs | No | Yes, except byes and leg byes |
| Bye or leg bye | The runs | Yes | No |

| To do this | Do this |
|---|---|
| Correct a ball in this over | Tap it in the row above the pad |
| Correct an earlier over | On **Card**, tap the over, then the ball |
| Correct who is on strike | Tap **Swap** |
| Give penalty runs, retire a batter, or change bowler mid-over | Tap **More** |
| Catch up after losing track | Tap **More**, enter the team score and the balls bowled, then **Fill in the gap** |
| End an over early, or after a miscount | Tap **End over** at any time |
| Go back to an over you ended | Tap **Undo**, or on **Card** tap the over, then **Reopen this over** |
| Shorten the match | On **Card**, tap **Change overs**. Changing the first innings also changes the second, unless it has begun |
| Fix the teams, date, toss or free hits | On **Card**, tap **Match details**. Correcting the toss also swaps who bats first |

In the row of balls, `•` is a dot ball, `Wd+1` a wide with a run, `Nb` a no ball, `2lb` two leg byes, `W` a wicket, `1W` a run out after one run, `P5` penalty runs and `?12` runs filled in after losing track.

## Setup

You need:

- Node 22.13 or later in the 22 series, or 24.3 or later in the 24 series
- for iPhone builds: a Mac with Xcode, and [CocoaPods](https://cocoapods.org) (`brew install cocoapods`)
- for Android builds: Java 17 (`brew install openjdk@17`) and the Android SDK, from Android Studio or its command-line tools

```bash
git clone https://github.com/KanishkHari/umpire-scorecard.git
cd umpire-scorecard
npm install
```

The `ios` and `android` folders are generated, so they are not in the repo. Create the one you need with:

```bash
npx expo prebuild --platform ios
```

```bash
npx expo prebuild --platform android
```

**Do not keep changes only in those folders.** They are ignored by Git and can be regenerated at any time. Put native settings in `app.json` instead.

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

### On Android

Tell the build where Java and the SDK are. These are the Homebrew and default locations on a Mac:

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=$HOME/Library/Android/sdk
```

Then start an emulator, or connect a phone with USB debugging on, and run:

```bash
npm run android
```

To test the standalone version, which works without the server, run this instead. It is signed with a public test key, so do not use it on a phone that holds real matches:

```bash
npx expo run:android --variant release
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

## Installing on an Android phone

Build one installer file, sign it with your private key and send it to the phone. The person opens it there and allows the install, with no computer needed. It needs Android 7 or later, works without your Mac and does not expire.

**Only ever send `dist/Umpire-Scorecard.apk`.** The build also leaves an `app-release.apk` in the `android` folder. That one is signed with a public test key, so anyone could make a fake update for it.

### Create the signing key (once)

This asks you to choose a password. Nothing appears while you type:

```bash
mkdir -p ~/keys && /opt/homebrew/opt/openjdk@17/bin/keytool -genkeypair -storetype PKCS12 -keystore ~/keys/umpire-scorecard.p12 -alias umpire -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Umpire Scorecard"
```

**Back up `~/keys/umpire-scorecard.p12` somewhere other than this Mac, and save the password in a password manager.** If you lose either one, you can never update the installed copies again. Never put the key in the project folder or send it to anyone.

### Build, sign and check

Run these from the project folder.

1. Set `JAVA_HOME` and `ANDROID_HOME` as in [On Android](#on-android), then build:

```bash
(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a)
```

2. Sign it. This asks for the key's password. It deletes the previous installer first, so a failed attempt cannot leave an old one there:

```bash
mkdir -p dist && rm -f dist/Umpire-Scorecard.apk && JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ~/Library/Android/sdk/build-tools/37.0.0/apksigner sign --ks ~/keys/umpire-scorecard.p12 --out dist/Umpire-Scorecard.apk android/app/build/outputs/apk/release/app-release.apk
```

3. Check it before you send it:

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ~/Library/Android/sdk/build-tools/37.0.0/apksigner verify --print-certs dist/Umpire-Scorecard.apk
```

Send it only if this says `CN=Umpire Scorecard`. If it says `Android Debug`, the file has the public key.

### Updating a phone

A new installer signed with the same key installs over the old app and keeps its matches.

An app signed with a different key, including any test build, cannot be updated this way. It has to be uninstalled, **which deletes its matches**, so:

1. In the old app, tap **Export all** and choose a folder on the phone.
2. Still in the old app, tap **Import** and choose that file. Continue only if it says **Nothing imported**, which means the file matches what is on the phone. If the phone has ever imported someone else's file, check the export first, because the new app may refuse it.
3. Uninstall the old app, install the new one and import the file.
4. Keep the file until every match appears.

If the old app will not open, do not uninstall it. Install a test build from this Mac over it first (see [On Android](#on-android)), then export.

Android's automatic backup to Google is turned off, so matches stay on the phone.

## Project layout

| File | What it does |
|---|---|
| `App.tsx` | Match list, moving between screens, saving and loading |
| `src/Setup.tsx` | Form for a new match, also used to edit match details |
| `src/Scorecard.tsx` | One match: tabs, score, undo, and which screen or sheet is open |
| `src/ScorePad.tsx` | The scoring screen: batters, bowler, this over and the pad |
| `src/Card.tsx` | The full scorecard |
| `src/sheets.tsx` | Forms for wickets, balls, overs, names, limits and **More** |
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
  "v": 2,
  "id": "1767000000000",
  "teams": ["Reds", "Blues"],
  "date": 1767000000000,
  "tossWonBy": 0,             // index into teams
  "elected": "bat",           // or "bowl"
  "freeHits": true,
  "innings": [
    {
      "batting": 0,           // index into teams
      "maxOvers": 20,
      "maxPerBowler": 4,
      "bowlers": ["Khan"],
      "batters": ["Patel", "Smith"],
      "striker": 0,           // index into batters, or null
      "nonStriker": 1,
      "overs": [{
        "bowler": 0,          // whoever is bowling now
        "done": false,        // true once the umpire ends the over
        "balls": [
          { "kind": "bat", "runs": 4, "bowler": 0, "batter": 0 },
          { "kind": "wide", "runs": 1, "bowler": 0, "batter": 0 },
          { "kind": "bat", "runs": 0, "bowler": 0, "batter": 1,
            "wicket": { "how": "caught", "out": 1, "fielder": "Jones", "time": 1767000600000 } }
        ]
      }],
      "penaltyBefore": 0,     // penalty runs won while fielding
      "penaltyAfter": 0,
      "start": 1767000000000, // null until the first ball
      "finish": null,
      "breaks": [{ "start": 1767001800000, "end": null, "reason": "Rain" }] // reason is optional
    }
    // the second innings has the same structure
  ]
}
```

- `kind` is `bat`, `wide`, `bye` or `legbye` for a delivery. `penalty`, `none` (a batter leaving between balls) and `missed` (balls the umpire lost track of) are not deliveries.
- `runs` leaves out the automatic run for a wide or no ball. A no ball has `"noBall": true`.
- Each ball keeps its own bowler, so an over can be shared.

Matches saved by the first version have no `v` and store only over totals. `upgrade` in `scoring.ts` converts them when the app opens. The first version cannot open matches saved by this one.

If you change this structure, raise `v` and extend `upgrade`, because people have matches on their phones.

### Calculated values

Everything except the balls, names and times is worked out and never stored, including:

- **Score and overs:** added up from the balls. An over the umpire has ended counts as one, even if it was miscounted.
- **Strike:** changes on odd runs and at the end of each over. The current strikers are stored, so **Swap** can correct them.
- **Bowler's figures:** leave out byes, leg byes and penalties. Run outs are not credited to the bowler.
- **Maidens:** six legal balls by one bowler with nothing charged to them.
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

- Matches exist only on the phone. Deleting the app or losing the phone loses any you have not exported.
- After a run out or a catch, check who is on strike. The app cannot know whether the batters crossed, so use **Swap** if it is wrong.
- Correcting an earlier ball does not change who is on strike now, or who faced the balls after it.
- An over shared by two bowlers counts as one of each bowler's allowed overs.
- The app does not work out the target or the result.
- Undo history clears when you leave the scorecard.
- The wicket timer does not sound an alert, because time limits vary between competitions.
- On Android, the app has only been tested on an Android 16 emulator so far.
- The app icon is still Expo's default.

## Troubleshooting

**The buttons do not vibrate**
iPhones turn vibration off in Low Power Mode. Also check that **System Haptics** is on under **Settings → Sounds & Haptics**. The simulator never vibrates.

**"Could not connect to development server"**
Run `npx expo start` in the project folder, then reopen the app. The Release version does not need the server.

**`ConfigError: The expected package.json path … does not exist`**
The command was run outside the project folder. Use `cd` to go there first.

**`Sandbox: bash deny file-write-create` when building**
Xcode's "Update to recommended settings" turns on a setting that blocks the build scripts. In the project's **Build Settings**, set **User Script Sandboxing** to **No**, and decline that prompt in future.

**The app is installed but will not open**
Trust the developer on the phone (step 7 of [Installing on an iPhone](#installing-on-an-iphone)). If it used to work, the 7-day limit has probably passed, so install it again.
