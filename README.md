# kmufti.com

A little hub of small games and toys — [kmufti.com](https://kmufti.com).

Everything here is hand-written HTML, CSS and vanilla JS. No build step, no
framework, nothing to `npm install`. The landing page is a launcher board of
tiles; each tile is a self-contained app living in its own folder.

## The projects

| Path | What it is |
|------|------------|
| **`/`** | The launcher: a board of tiles under a thermal-image "KMUFTI", with live "N active" counts on each tile. |
| **`/genre-athenaeum/`** | **Genre Athenaeum** — a cozy 3D library in the snow. 100 books per genre start out dusty and misplaced; read them, drag them or throw them (real physics) onto the right bookcase, and the room colors in, the candles light and the fire grows. Step-by-step hints, a Gather button, and no repeats on replay. All client-side; the books live in `library.js`. |
| **`/infinite-kitchen/`** | **Infinite Kitchen** — start from six elements (Water, Grain, Plant, Animal, Salt, Sugar) and the tools in a 3D kitchen, and combine your way to anything food. Every combo is hand-written in `core.txt`; `node infinite-kitchen/core.js` builds `recipes.json` from it. |
| **`/puzzle/`** | **Jigsaw** — one shared jigsaw puzzle. Everyone works the same table at once, you watch each other drag pieces, and a finished puzzle is shelved and replaced automatically. |
| **`/chameleon/`** | **Meccha Chameleon** — a blank figure is hiding in today's photo, blended into it. Find it fast; your time and click count are the only score. One a day. |
| **`/wishlist/`** | **Wishlist** — paste a product link (or use the **+ wish** bookmarklet) and it unfurls into a draggable cutout on a scrapbook board, with a shopping cart and a shareable list. |
| **`/white-canvas/`** | **White Canvas** — a shared r/place-style pixel wall. Everyone draws on the same 180×300 grid, live, and every pixel stays. |
| **`/yahtzee/`** | **Yahtzee** — red casino dice on blue velvet in an 80s airbrush-noir penthouse, thrown with real physics. Play the bot, or a stranger 1v1 over a socket. |
| **`/bust/`** | **Don Marbleone** — a marble don in gold aviators and an iced-out grill. Five weapons, pistol to rocket launcher: shoot the bling off him and carve the stone (real CSG geometry); restore runs it all backwards. |
| **`/dailies/`** | **Dailies** — an ink-and-wash almanac of every Wordle-type daily game, with your own "Today's Page" and Bardudi, a bird who hops you to the next game. Resets at midnight; all in localStorage. |
| **`/destroy/`** | **Destroy** — every word on a page becomes a platform and every picture a target; run, fly and blow it apart. Plays its demo article, any kmufti.com page, or any site via a bookmarklet. |
| **`/jeopardy/`** | **Jeopardy!** — a multi-team Jeopardy game with 600 real episodes, a custom board builder and a library of original modern/nostalgia categories. |
| **`/translate/`** | **Lost in Translation** — a phrase appears in a mystery language. Guess what it means, and name the language for bonus points. |
| **`/real-or-fake/`** | **Real or Fake** — ten headlines a day, the same for everyone. Some really happened, the rest are satire or AI-made fakes (the fake bank is `fakes.txt`). Call each before the stamp comes down. |
| **`/game-board/`** | **Game Board** — party games for a room full of phones: **Wavelength**, **Imposter**, **Out of Ten.**, **Draft** (1v1 bidding), **21 Questions** and **Stop the Clock**. Each lives in its own subfolder. |
| *VITALIS* | Linked from the hub, hosted elsewhere: a Mars-crew health monitor built for NASA Space Apps 2026. |

## Not on the board yet

Live at their URLs but not linked from the hub:

| Path | What it is |
|------|------------|
| **`/atlantis/restore/`** | **Atlantis: Restore** (prototype) — a drowned shrine to scrub back to life. Hunt fish with a trident for drachmas, buy tools (Broom, Scissors, toothbrush…), and clean the grime off room by room. The rooms are modelled and baked in Blender (`atlantis/_hall/`, `atlantis/blender/`) into `atlantis/baked/`. Heavy on RAM. |
| **`/atlantis/`** | **Atlantis: Echo** — the earlier echo-location prototype, with a toggle over to Restore. |
| **`/resume/`** | **Résumé** — an upload-a-PDF résumé site with a surreal matte pool/colonnade hero. Work in progress. |

Smaller pages: `/then/` is what the launcher looked like before,
`/privacy/` is a privacy policy for a separate app, and `/jeoprady/` just
redirects to `/jeopardy/` (the old misspelled URL).

## Architecture

Mostly static files. A few small zero-dependency Node backends do the live bits:

| Backend | Port | Does |
|---------|------|------|
| `wishlist/server.js` | 8021 | Link unfurling (title/image/price scrape) + an image proxy, with an SSRF guard. |
| `draw/server.js` | 8022 | The White Canvas pixel wall — authoritative grid, snapshot + deltas over Server-Sent Events. No wipe route, so the wall is permanent. |
| `puzzle/server.js` | 8023 | The Jigsaw table — piece positions and presence over a hand-rolled WebSocket. |
| `yahtzee/server.js` | 8024 | 1v1 matchmaking and every dice roll, so no client can invent a number. A match lives in memory. |
| `chameleon/server.js` | 8025 | Practice photos for Meccha Chameleon, fetched from Pexels and cached on our own origin so the game can read their pixels. |
| `admin/server.js` | 8026 | The private ops dashboard at `/admin/` — uptime, visitor numbers from the nginx log, host health. Localhost-bound, password on the nginx side. |
| `infinite-kitchen/server.js` | 8027 | Every pair a player tried that has no recipe yet, so the next batch can be written. |
| `game-board/server.js` | 8028 | Rooms for all six Game Board games (each game's logic in its own `*-server.js`), plus Real or Fake's daily headlines. Nothing persisted. |
| `human/server.js` | 8029 | The "are you human" check (Cloudflare Turnstile). nginx asks it via `auth_request` before letting writes through to the other backends. Off when no secret is set. |

`draw/server.js` is the backend for `/white-canvas/` — the folder name is a
leftover from when the canvas lived behind the launcher.

In production nginx serves the static files and proxies each `/<project>/api/`
to its backend. Runtime state lives outside the repo (`/var/lib/kmufti-*/`), so
a pull can't wipe a puzzle in progress or the uptime history. Everything else
that persists — wishlist boards, game stats — is in the visitor's
`localStorage`.

Shared bits at the root:

- `you.js` — your name + colour, shared by every game
- `presence.js` — tells the hub someone's on a page, for the tile's "N active"
- `human.js` — the Turnstile check, for pages that write to a backend
- `analytics.js` — PostHog; nginx injects it into every page, so local copies send nothing

## Repo layout

```
index.html  styles.css  app.js   the launcher page
projects.js                      the tile list + the Game Board games
artwork.js  heat-word.js         tile artwork and the KMUFTI header, drawn in code
board-games.js                   the Game Board window on the hub
reorder.js  cover-picker.js      local-only tools for trying tile orders and covers
<project>/                       one folder per app, each self-contained
draw/  human/                    backends with no frontend of their own
admin/                           the private ops dashboard (not linked from the hub)
_lab/                            scratch test pages (not part of the site)
deploy/                          nginx.conf, systemd units, the deploy script
NOTES.md                         day-to-day ops cheat sheet (Mac vs server, restarts)
verdicts.sh                      pulls down Meccha Chameleon rounds you flagged
.github/workflows/               auto-deploy on push + the daily puzzle mover
```

## Running it locally

Serve the static pages from the repo root:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. The frontends detect localhost and talk to
the backends on their own ports, so start whichever ones you need:

```bash
node wishlist/server.js          # 8021
node draw/server.js              # 8022
node puzzle/server.js            # 8023
node yahtzee/server.js           # 8024
node chameleon/server.js         # 8025
node admin/server.js             # 8026 — then open http://localhost:8026/admin/
node infinite-kitchen/server.js  # 8027
node game-board/server.js        # 8028
node human/server.js             # 8029
```

Node 16+ is plenty.

## Adding things

**A project.** Add one object to `projects.js` (`slug`, `title`,
`description`, `tags`, `accent`, `accentBg`, `href`, `status`) and the tile
renders itself. Give it artwork in `artwork.js` keyed by the same slug.

**A puzzle.** Drop an image in `puzzle/images/puzzles-queue/` and push. The
file name is the title and piece count (`red-canyon-100.jpg` = Red Canyon,
about 100 pieces). A daily GitHub Action moves solved ones to
`done-puzzles/`, which replay when the queue runs dry. `puzzles.json` only
holds exceptions.

**A daily game.** Add it to `dailies/games.js`, then run
`node dailies/fetch-thumbs.js` to save its share image into `dailies/thumbs/`.

**Jeopardy boards.** `jeopardy/build_boards.py` regenerates `boards.json` and
`categories.json` from `JEOPARDY_CSV.csv` (git-ignored; the generated JSON is
committed).

When you change a CSS or JS file, bump its `?v=` in the referencing HTML so
browsers fetch the new one.

## Deploying

Push to `main`. GitHub Actions (`.github/workflows/deploy.yml`) logs into the
server, pulls, restarts any backend whose `server.js` changed, and checks the
site answers. `./deploy.sh "what you changed"` is a shortcut that commits and
pushes. See [DEPLOY.md](DEPLOY.md) for the full server + nginx setup.
