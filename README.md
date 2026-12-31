# Family Bingo

A scavenger hunt bingo board for every family trip, drawn like our printed cards. Built for an iPhone that often has no signal.

## What it does

- **Set up a trip**: pick the place and date. The app suggests 24 squares that suit the season, the landscape and whether there's snow, plus a bonus list. Choose easy, balanced or tricky. Swap anything, or add your own.
- **Play**: tap a square to circle it, tap it again to erase it or add a photo. Every line of five is a bingo, play carries on, and a full board gets the big finale. Rare finds get their own celebration.
- **Come back**: reuse any past board, shuffled, or keep only the squares that fit the new trip.
- **Print** the card on Letter paper, blank or with your circles, or up to four different cards at once.
- **Our squares**: change when any square is suggested and how easy it is to find, or leave it off new boards.
- **Memories**: photos, rare sightings and totals across every trip.

Boards, photos and custom squares are stored only on the device. Use Settings, Backup to copy them elsewhere.

## Run it

    npm install
    npm run dev

    npm test           # game rules and suggestions
    npm run test:e2e   # builds the app and plays it on an emulated iPhone (needs Playwright)

## Put it on a phone

Open https://shaneaus10.github.io/Family-Bingo/ in Safari, tap Share, then Add to Home Screen. Open it from there once while online. After that it works with no signal.

## Publish an update

Every change to `main` is tested, built and published to GitHub Pages by `.github/workflows/publish.yml`. On the phone, go to Settings and tap **Refresh app** to get it right away.

- To add a square, add a row to `src/data/items.ts`. A new drawing goes in `public/icons/` and in `ICONS`; `tools/art/` has the scripts that match the card's style.
- Don't rename or remove a drawing. Saved boards refer to drawings by name.

One-time setup, in the repository's settings: under Pages, set Source to GitHub Actions. On a free plan the repository must also be public.

## Where things are

- `src/data/items.ts`: every built-in square, with where and when it can be found
- `src/data/places.ts`: places the app knows offline, including their snowy months
- `src/lib/game.ts`: suggestions, shuffling and winning
- `src/lib/card.ts`: the printable card
- `src/lib/update.ts`: the Refresh app button

Artwork and font credits are in `CREDITS.md`.
