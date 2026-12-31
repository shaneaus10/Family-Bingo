# Family Bingo

A scavenger hunt bingo board for every family trip, drawn like our printed cards. Built for an iPhone that often has no signal.

## What it does

- **Set up a trip**: pick the place and date. The app suggests 24 squares that suit the season, the landscape and whether there's snow, plus a bonus list. Swap anything, or add your own.
- **Play**: tap a square to circle it, tap it again to erase it or add a photo. Every line of five is a bingo, play carries on, and a full board gets the big finale. Rare finds get their own celebration.
- **Come back**: reuse any past board, shuffled, or keep only the squares that fit the new trip.
- **Print** the card on Letter paper, blank or with your circles.
- **Memories**: photos, rare sightings and totals across every trip.

Boards, photos and custom squares are stored only on the device. Use Settings, Backup to copy them elsewhere.

## Run it

    npm install
    npm run build
    npm start          # http://localhost:3000

For development, run `npm run dev` (and `npm run dev:server` if you are working on AI).

    npm test           # game rules, suggestions, AI server
    npm run test:e2e   # plays the built app on an emulated iPhone (needs Playwright)

## Put it on a phone

It must be served over HTTPS once so the phone can install it. Open the address in Safari, tap Share, then Add to Home Screen, and open it from there once while online. After that it works with no signal.

- **With AI**: any host that runs Node. Build with `npm run build`, start with `npm start`.
- **Without AI**: `dist/` is a plain static site and can go on any static host.

## AI (optional)

Copy `.env.example` to `.env`, or set the same variables on the host. Buttons only appear when a key is set and there's internet.

| Variable | Turns on |
| --- | --- |
| `FAMILY_CODE` | Required for any AI. Typed once per device, so strangers can't spend your credit. |
| `ANTHROPIC_API_KEY` | "Ask AI for ideas" for a specific place |
| `GEMINI_API_KEY` | New drawings in the card's style, saved to your library |

Daily limits default to 40 idea requests and 60 drawings. The counters reset if the server restarts, so also set a spending limit with each provider.

## Where things are

- `src/data/items.ts`: every built-in square, with where and when it can be found
- `src/data/places.ts`: places the app knows offline, including their snowy months
- `src/lib/game.ts`: suggestions, shuffling and winning
- `src/lib/card.ts`: the printable card
- `server/`: serves the app and the two AI requests

Artwork and font credits are in `CREDITS.md`.
