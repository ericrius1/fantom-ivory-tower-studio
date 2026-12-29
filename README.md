# Roland FANTOM 6 EX × The Ivory Tower — Interactive Synth Studio

An interactive, layer-by-layer synth curriculum designed for practicing **Luke P Cunningham's Tribute Remix of *The Ivory Tower*** (*The NeverEnding Story*, 1984 — Klaus Doldinger & Giorgio Moroder) right alongside a **Roland FANTOM 6 EX** workstation.

## Features
- **8-Module Guided Curriculum**: Progresses from FANTOM 6 EX orientation (Scenes & Zones) → Klaus Doldinger's *Night Hob* staccato ostinato → TR-REC 16-step drum sequencing → EX-exclusive ACB analog bass & filter sweeps → layered Strings/Choir chords & keyboard splits → soaring Brass/Bell melody → heroic Eb/Db/G Major climax → full live Pattern → Group → Song performance.
- **Direct Browser ↔ FANTOM 6 EX Web MIDI + DAW CTRL Engine**:
  - Talks directly to both `FANTOM-6 7 8` and `FANTOM-6 7 8 DAW CTRL` via Chrome/Edge Web MIDI (`sysex: true`).
  - Drives the **FANTOM 6 EX's built-in color touchscreen** (6 layer columns, 8 module rows, 6×8 progress grid, live chord & BPM readout) and **16 physical RGB pads**.
  - Supports **Web MIDI Wait Mode** on the 61-key bed (flashes your FANTOM pads green and advances when you nail a chord or note!).
  - Includes a **Hardware Lab** to test custom screen text, pad colors, live Cutoff/Resonance CCs, and raw bidirectional MIDI frames.
- **Glanceable Music Stand UI + Built-In 80s Web Audio Synth**: 50% / 75% / 100% speed drills, interactive 61-key keyboard with beginner fingerings, TR-REC 16-step drum preview, and distraction-free Music Stand zoom mode.
- **Private GitHub Gist Cloud Sync + AI Coach MCP Server**: Stores progress, mastery, practice notes, and open AI questions in a private GitHub Gist (token stays strictly in your browser's `localStorage`), paired with `mcp-server/` so your AI coach can read your live spot and post coaching replies right back into your lesson cards.

## Local Development
```bash
npm install
npm run dev
```

## MCP Server Setup
```bash
cd mcp-server
npm install
FANTOM_GIST_ID=<your-private-gist-id> node index.js
```
