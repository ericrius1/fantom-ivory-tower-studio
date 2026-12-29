# The Ivory Tower, one part at a time

A practice companion for learning Luke P Cunningham's tribute remix of *The Ivory Tower* on a Roland FANTOM 6 EX.
It is made to be read at a glance from the piano bench: one job per page, very large type, and a piano that turns its own pages.

Live: https://ericrius1.github.io/fantom-ivory-tower-studio/

## How it works

- **Song map.** The home page is the song's timeline. Each part is a bar that fills in as you learn it. Red is the left hand, green is the right.
- **Lessons.** Each one runs: listen, set up the sound, play, then say how it felt.
- **Playing.** The page shows the chord, the fingers and what comes next, and waits until you play it. *Hear it* plays it for you. *Play along* counts you in and scores your timing.
- **Dive deeper.** Most pages can fold up a longer explanation of the sound design or theory behind the step, with figures you can play. It starts simple and gets deeper through the lessons. The text is in `src/data/dives.ts`.
- **Hands stay on the piano.** Over Web MIDI (Chrome or Edge), the top key goes to the next page and the B below it goes back. In DAW CTRL mode the FANTOM's screen shows the current chord and progress, and the pads work as a remote.
- **Progress.** Saved in the browser. Add a GitHub token with the `gist` scope in Settings to sync it to a private gist.

## Develop

```bash
npm install
npm run dev
npm run build
```

Lessons live in `src/data/curriculum.ts`. The site is the contents of `dist/` on the `gh-pages` branch.

## Coach (MCP server)

`mcp-server/` lets an AI assistant read the synced progress and leave notes in the lessons.

```bash
cd mcp-server
npm install
FANTOM_GIST_ID=<your-private-gist-id> node index.js
```
