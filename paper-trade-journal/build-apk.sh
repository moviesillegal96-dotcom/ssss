#!/bin/sh
# Copies the newest app files into the Android project and builds PaperTradeJournal.apk.
# Needs JDK 21, Node 22 or newer, and the Android SDK (ANDROID_HOME) with platform 37.0.
set -e
cd "$(dirname "$0")"
[ -f android/app/journal.keystore ] || echo "NOTE: android/app/journal.keystore is missing. Phones will refuse this APK as an update of an older one."
npm test
npx -y -p node@24 -c 'node node_modules/@capacitor/cli/bin/capacitor sync android'
(cd android && ./gradlew assembleDebug --console=plain -q)
cp android/app/build/outputs/apk/debug/app-debug.apk PaperTradeJournal.apk
# The files inside must be the ones we just tested
for f in $(cd www && find . -type f | sed 's|^\./||'); do unzip -p PaperTradeJournal.apk "assets/public/$f" | cmp - "www/$f"; done
echo "Built PaperTradeJournal.apk"
