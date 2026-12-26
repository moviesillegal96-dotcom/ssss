# Paper Trade Journal

An offline Android app for practising trades on paper, with loss limits that tell you when to stop. No real trading, no exchange login, and it works fully offline.

## Install

1. On the phone, open [`PaperTradeJournal.apk`](PaperTradeJournal.apk) on GitHub and tap download.
2. Open the file. Android asks to allow installs from that app: allow it once.
3. Tap Install. Play Protect may warn about an unknown app, because it is not from the Play Store.

Needs Android 8 or newer, and an up-to-date Android System WebView (version 123 or newer).

**Before every update:** Limits and settings, then Save backup.

## Files

| Path | What it is |
|---|---|
| `www/calc.js` | The original sums and stop rules. Do not change without a test. |
| `www/money.js` | The newer calculators |
| `www/store.js`, `www/pin.js` | What is saved, and the PIN lock |
| `www/device.js` | Everything that differs between Android and a browser |
| `www/app.js`, `index.html`, `styles.css` | Screens |
| `android/` | The Android project |
| `reference/` | The original single-file app, used by the tests |

## Test and build

```
npm install
npx playwright install chromium   # only for the three browser tests below
npm test                          # sums and stop rules, compared with the original
node tests/flow.mjs               # uses the app like a person
node tests/phone.mjs              # Android-only parts, against a pretend phone
node tests/shoot.mjs <folder>     # screenshots at 360px, light and dark
npm run apk                       # builds PaperTradeJournal.apk
```

Building needs JDK 21 and the Android SDK with platform 37.0.

The signing key, `android/app/journal.keystore`, is not in git because this repository is public. An APK signed with a different key will not install over the old app. Without the key you must save a backup, uninstall, install, and restore.
