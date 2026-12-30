# HealthPlus

A healthy weight-gain planner built around Ghanaian meals. It installs on phones and computers and works offline.

## Use it on this PC
1. Double-click `Start HealthPlus.cmd`. The app opens in your browser.
2. In Chrome or Edge, press **Install app** at the **Profile and settings** screen.
3. Once installed, it opens from the Start menu, even with the black window closed.

## Put it on a phone
Phones only install apps from a secure (https) address, so the `app` folder has to be hosted. Any static host works, such as Netlify, Cloudflare Pages or GitHub Pages. There is nothing to build: upload the contents of `app`.
- **Android:** open the address in Chrome and press **Install app**.
- **iPhone:** open it in Safari, tap Share, then Add to Home Screen.

## Your data
Without an account, everything stays on the device and devices do not sync. Use **Save a backup** and **Restore a backup** at the **Profile and settings** screen to move your plan. Clearing the browser's site data erases it.

## Change things
- Meals, workouts, kitchen list and nutrition library: `app/data.js`
- Food photos: `app/photos`, with credits in `app/photos.js` (keep the credits, the licences require them)
- Hero and shake pictures (made with ChatGPT): `app/img`
- Colours and type: the first line of `app/styles.css`
- Exercise drawings: `app/figures.js`
- Calorie and weight goals: `app/targets.js`
- After any change, raise `VERSION` in `app/sw.js` so installed copies update.
- Run the checks: `node --test`

## Reminders
Alarms ring full screen while the app is open. With the app closed, signed-in people get a notification that sounds and vibrates again and again for about a minute until it is answered. A website cannot sound the phone's own clock alarm; **Add to my calendar** is the alternative.

## Android app
`android` holds the Android app. It shows the live website, so changes to the site reach it without a new download, and it carries a copy for opening without internet. It turns reminders into real alarms that ring full screen, even when the phone is locked.
- GitHub builds it and tests the alarms on Android 14 and 15 after every change to `android` or `app` (Actions, Android app).
- To release a new version: raise `versionCode` and `versionName` in `android/app/build.gradle.kts`, push, wait for the checks, then attach the `HealthPlus.apk` they produce to a new GitHub release.
- The signing key is in `android-signing` on this PC only. Back it up: without it, updates cannot install over the existing app.
- Google Play limits exact alarms and full-screen alerts to apps that need them, so a Play Store listing must explain that people set alarms in it.

## Accounts and syncing
Accounts run on the Supabase project "HealthPlus". The app's settings for it are in `app/config.js` and are safe to be public.
- Database and privacy rules: `supabase/schema.sql`
- Alarms while the app is closed: `supabase/functions/remind`, called every minute by `supabase/schedule.sql`. It makes its own keys on the first run and keeps them in the `server_settings` table. If you move to a new project, copy `publicKey` from there into `app/config.js`.
- In the Supabase dashboard, under Authentication, URL Configuration, the Site URL must be the app's web address.
- **Email confirmation is off**, so people are signed in as soon as they create an account and forgotten passwords cannot be reset by email. Before many people rely on the app, add an email service under Authentication, Emails, SMTP Settings, turn on Confirm email under Sign In / Providers, and set `email: true` in `app/config.js`. Supabase's built-in email only reaches members of your Supabase team.

## Publish an update
The live site is the `gh-pages` branch, a copy of the `app` folder. After committing to `main`:

    git push origin main
    git subtree push --prefix app origin gh-pages

The app was first called Chop Well. The web address and the saved-data key keep that name so existing installs and backups still work.
