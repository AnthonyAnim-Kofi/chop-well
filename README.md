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
Everything stays on the device. Devices do not sync. Use **Save a backup** and **Restore a backup** at the **Profile and settings** screen to move your plan. Clearing the browser's site data erases it.

## Change things
- Meals, workouts, kitchen list and nutrition library: `app/data.js`
- Food photos: `app/photos`, with credits in `app/photos.js` (keep the credits, the licences require them)
- Hero and shake pictures (made with ChatGPT): `app/img`
- Colours and type: the first line of `app/styles.css`
- Exercise drawings: `app/figures.js`
- Calorie and weight goals: `app/targets.js`
- After any change, raise `VERSION` in `app/sw.js` so installed copies update.
- Run the checks: `node --test`

## Publish an update
The live site is the `gh-pages` branch, a copy of the `app` folder. After committing to `main`:

    git push origin main
    git subtree push --prefix app origin gh-pages

The app was first called Chop Well. The web address and the saved-data key keep that name so existing installs and backups still work.
