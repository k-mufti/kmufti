# kmufti.com

A little hub of small projects — [kmufti.com](https://kmufti.com).

Everything here is hand-written HTML, CSS and vanilla JS. No build step, no
framework, no npm dependencies. The landing page is a launcher board of tiles;
each tile is a self-contained app living in its own folder.

## The projects

| Path | What it is |
|------|------------|
| **`/`** | The launcher: tiles on a mounting board, with a DVD-screensaver bouncing behind them. |
| **`/puzzle/`** | **Jigsaw** — one shared jigsaw puzzle. Everyone works the same table at once, you watch each other drag pieces, and a finished puzzle is shelved and replaced automatically. |
| **`/jeopardy/`** | **Jeopardy!** — a multi-team Jeopardy game with 600 real episodes plus a custom board builder and a library of original modern/nostalgia categories. |
| **`/wishlist/`** | **Wishlist** — paste a product link (or use the **+ wish** bookmarklet) and it unfurls into a draggable cutout on a scrapbook board, with a shopping cart and a shareable list. |
| **`/chameleon/`** | **Meccha Chameleon** — a blank figure is hiding in today's photo, blended into it. Find it fast; your time and click count are the only score. One a day. |
| **`/white-canvas/`** | **White Canvas** — a shared r/place-style pixel wall. Everyone draws on the same 180×300 grid, live, and every pixel stays. |
| **`/translate/`** | **Lost in Translation** — a phrase appears in a mystery language. Guess what it means, and name the language for bonus points. |
| **`/infinite-kitchen/`** | **Infinite Kitchen** — start from six elements (Water, Grain, Plant, Animal, Salt, Sugar) and the tools in a 3D kitchen, and combine your way to anything food. Every combo is hand-written in `core.txt`; `node infinite-kitchen/core.js` builds `recipes.json` from it. |
| **`/yahtzee/`** | **Yahtzee** — five red casino dice on blue velvet in a penthouse over the city, thrown with real physics. Play the bot, or a stranger 1v1 over a socket. |
| **`/genre-athenaeum/`** | **Genre Athenaeum** — a cozy 3D library in the snow. 160 real books start out dusty and misplaced; read them, drag them or throw them (real physics) onto the right genre's bookcase, and the room colors in, the candles light and the fire grows. All client-side; the books live in `library.js`. |
| **`/dailies/`** | **Dailies** — an ink-and-wash almanac of every Wordle-type daily game: "The Almanac" is the catalogue (as illustrated plates), "Today's Page" is your own list with a "Next chapter" button and Bardudi, a bird who hops to the next game. Resets at midnight; all in localStorage. Add a game in `dailies/games.js`, then run `node dailies/fetch-thumbs.js` to save its official share image into `dailies/thumbs/` (games without one fall back to an ink drawing in `dailies/art.js`). |
| **`/destroy/`** | **Destroy** — every word on a page becomes a platform and every picture a target; run, fly and blow it apart. Plays its demo article, any kmufti.com page (in a same-origin frame), or any site via a bookmarklet. All client-side, in `destroy.js`. |

## Architecture

Mostly static files. A few small zero-dependency Node backends do the live bits:


| Backend | Port | Does |
|---------|------|------|
| `wishlist/server.js` | 8021 | Link unfurling (title/image/price scrape) + an image proxy, with an SSRF guard. |
| `draw/server.js` | 8022 | The White Canvas pixel wall — authoritative grid, snapshot + deltas over Server-Sent Events. Read/paint only; there is no wipe route, so the wall is permanent. |
| `puzzle/server.js` | 8023 | The Jigsaw table — piece positions and presence over a hand-rolled WebSocket. |
| `yahtzee/server.js` | 8024 | The Yahtzee table — 1v1 matchmaking and every dice roll, so no client can invent a number. Nothing persisted; a match lives in memory. |
| `chameleon/server.js` | 8025 | Practice photos for Meccha Chameleon, fetched from Pexels and cached on our own origin so the game can read pixels off them. The daily puzzle needs none of it. |
| `infinite-kitchen/server.js` | 8027 | Infinite Kitchen's to-do list: every pair a player tried that has no recipe yet, so the next batch can be written. |
| `game-board/server.js` | 8028 | Game Board's rooms. Runs Frequency and Imposter. Frequency: teams, turns and scores, and the hidden target, which only the psychic is sent until the reveal. Nothing persisted. |
| `admin/server.js` | 8026 | The private ops dashboard at `/admin/` — uptime, visitor numbers read out of the nginx log, host health. Bound to localhost, password on the nginx side, not linked from anywhere. |

`draw/server.js` is the backend for `/white-canvas/` — the canvas used to live
behind the launcher tiles, and the folder name stuck.

In production nginx serves the static files and proxies each `/<project>/api/`
to its backend. Runtime state lives outside the
repo (`/var/lib/kmufti-puzzle/`, `/var/lib/kmufti-admin/`) so a `git pull` can't wipe a puzzle in
progress or the uptime history. Everything else that persists — wishlist boards, game stats — is in
the visitor's `localStorage`.


## Repo layout

```
index.html  styles.css  app.js   the launcher page
projects.js                      the tile list (one object per project)
artwork.js                       tile artwork, drawn in code
you.js                           your name + colour, shared by every game
<project>/                       one folder per app, each self-contained
draw/server.js                   white-canvas backend (no frontend of its own)
admin/                           the private ops dashboard (not linked from the hub)
deploy/                          nginx.conf + the systemd units
deploy.sh                        commit, push, pull on the VPS
```


## Running it locally

The static pages need any file server, from the repo root:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. The frontends detect localhost and talk to
the backends on their own ports, so start whichever ones you need:

```bash
node wishlist/server.js   # 8021
node draw/server.js       # 8022
node puzzle/server.js     # 8023
node yahtzee/server.js    # 8024
node chameleon/server.js  # 8025
node infinite-kitchen/server.js  # 8027
node game-board/server.js        # 8028
node admin/server.js      # 8026 — then open http://localhost:8026/admin/
```

The dashboard is the one that serves its own page, because it is the only page
here that must never be reachable without going through nginx. Locally there is
no access log to read and no systemd to ask, so it shows what it can (the
backends you started, the box, the git commit) and says so about the rest.

Node 16+ is plenty — there is nothing to `npm install`.

## Adding things

**A project.** Add one object to `projects.js` (`slug`, `title`,
`description`, `tags`, `accent`, `accentBg`, `href`, `status`) and the tile
renders itself. Give it artwork in `artwork.js` keyed by the same slug.

**A puzzle.** Drop an image in `puzzle/images/` and add a row to
`puzzle/puzzles.json`. The piece grid and image dimensions are worked out from
the file, and a running table picks it up at the next changeover — no restart.

**Jeopardy boards.** `jeopardy/build_boards.py` regenerates `boards.json` and
`categories.json` from `JEOPARDY_CSV.csv`. That CSV is git-ignored; the
generated JSON is committed and is all the live game needs.

Static edits are live on the next pull. When you change a CSS or JS file, bump
its `?v=` in the referencing HTML so browsers fetch the new one.

## Deploying

```bash
./deploy.sh "what you changed"
```


Commits, pushes, and pulls on the VPS. Restart a systemd unit only when its
`server.js` changed. See [DEPLOY.md](DEPLOY.md) for the full VPS + nginx
setup.
