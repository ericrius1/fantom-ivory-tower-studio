import type { Dial, Patch } from '../audio/lab'
import type { SynthPreset } from '../types/curriculum'

export interface SoundFigure {
  kind: 'sound'
  show: 'envelope' | 'filter' | 'wave' | 'detune' | 'vibrato' | 'room'
  notes: number[]
  dials: Dial[]
  presets: { label: string; patch: Partial<Patch>; caption?: string }[]
}
export interface KeysFigure {
  kind: 'keys'
  sound: SynthPreset
  sharps?: boolean
  /** Count the keys between neighbouring notes. */
  gaps?: boolean
  options: { label: string; caption: string; chords: { name?: string; role?: string; notes: number[] }[] }[]
}
export interface RhythmFigure {
  kind: 'rhythm'
  bpm: number
  options: {
    label: string
    caption: string
    /** How late the off sixteenths are, as a fraction of a step. */
    swing?: number
    /** Random lateness, in milliseconds. */
    loose?: number
    rows: { name: string; note: number; steps: number[] }[]
  }[]
}
export interface ChainFigure {
  kind: 'chain'
  links: { name: string; text: string }[]
}
export type Figure = SoundFigure | KeysFigure | RhythmFigure | ChainFigure | { kind: 'midi' }

export interface DivePart {
  heading: string
  /** Paragraphs. **Bold** marks a term being introduced. */
  text: string[]
  terms?: [term: string, meaning: string][]
  figure?: Figure
}

export interface Dive {
  title: string
  parts: DivePart[]
  /** One thing to do on the FANTOM. Same markup as a setup action. */
  tryIt?: string
}

const KICK = { name: 'Kick', note: 36, steps: [1, 5, 9, 13] }
const SNARE = { name: 'Snare', note: 38, steps: [5, 13] }
const HATS = { name: 'Hi-hat', note: 42, steps: [1, 3, 5, 7, 9, 11, 13, 15] }
const SIXTEENTHS = { name: 'Hi-hat', note: 42, steps: Array.from({ length: 16 }, (_, i) => i + 1) }
const TOM = { name: 'Low tom', note: 43, steps: [1, 14, 15, 16] }

const run = (...notes: number[]) => notes.map((n) => ({ notes: [n] }))

const STRINGS: Partial<Patch> = { wave: 'sawtooth', detune: 0.3, cutoff: 0.68, a: 0.05, d: 0.45, s: 0.6, r: 0.25 }
const BASS: Partial<Patch> = { wave: 'sawtooth', cutoff: 0.3, res: 0.3, sweep: 0.45, a: 0, d: 0.45, s: 0.35, r: 0.15 }
const PAD: Partial<Patch> = { wave: 'sawtooth', detune: 0.4, cutoff: 0.48, a: 0.8, d: 0.6, s: 0.85, r: 0.8, room: 0.4, tail: 0.65 }
const BRASS: Partial<Patch> = { wave: 'sawtooth', detune: 0.25, cutoff: 0.34, res: 0.1, sweep: 0.6, a: 0.42, d: 0.6, s: 0.7, r: 0.3 }
const BELL: Partial<Patch> = { wave: 'triangle', cutoff: 0.95, a: 0, d: 0.85, s: 0, r: 0.75, room: 0.45, tail: 0.7 }

/**
 * Optional reading, keyed by page id. Early lessons say one thing; later ones
 * lean on what the earlier ones explained.
 */
export const DIVES: Record<string, Dive> = {
  /* ---------- 1 Set up ---------- */

  'm1-f4': {
    title: 'What travels down the cable',
    parts: [
      {
        heading: 'Instructions, not sound',
        text: [
          'The cable can carry audio, but this page only uses **MIDI**. MIDI is a list of instructions: this key went down, this hard, now it came up.',
          'That’s how this page knows which chord you played without listening to it. Middle C is always number 60, and each key to the right adds one.',
        ],
        figure: { kind: 'midi' },
      },
    ],
    tryIt: 'Play one key softly, then hard. The second number is how fast the key went down.',
  },

  'm1-f1': {
    title: 'Scenes, zones and tones',
    parts: [
      {
        heading: 'What a scene holds',
        text: [
          'A **tone** is one sound, like a brass or a bass. A **zone** is a slot you put a tone in. A **scene** is 16 of those slots plus the mix, effects and patterns around them.',
          'So choosing a scene is like sitting down at a different rig, with every instrument already plugged in.',
        ],
        figure: {
          kind: 'chain',
          links: [
            { name: 'Key', text: 'You press it' },
            { name: 'Zone', text: 'Decides whether to answer' },
            { name: 'Tone', text: 'Makes the sound' },
            { name: 'Mix', text: 'Sets level and effects' },
          ],
        },
      },
    ],
  },

  'm1-f3': {
    title: 'What 123 means',
    parts: [
      {
        heading: 'Beats per minute',
        text: [
          'At 123 there are 123 beats in a minute, so each one lasts just under half a second. Four beats make a **bar**.',
          'Beats split in half, and in half again. Two to a beat are **eighth notes**. Four to a beat are **sixteenth notes**, and there are 16 in a bar.',
        ],
        figure: {
          kind: 'rhythm',
          bpm: 123,
          options: [
            { label: 'Beats', caption: 'Four in a bar. This is where you’d tap your foot.', rows: [KICK] },
            { label: 'Eighths', caption: 'Two for every beat.', rows: [KICK, HATS] },
            { label: 'Sixteenths', caption: 'Four for every beat. The racing strings feel comes from here.', rows: [KICK, SIXTEENTHS] },
          ],
        },
      },
    ],
  },

  zones: {
    title: 'How seven sounds fit together',
    parts: [
      {
        heading: 'Everyone gets their own floor',
        text: [
          'Two sounds playing in the same range blur into one. So each part lives at its own height: bass at the bottom, chords in the middle, bells on top.',
          'The height of a part is called its **register**. Choosing it well does more for a mix than any effect.',
        ],
        figure: {
          kind: 'keys',
          sound: 'piano',
          options: [
            { label: 'Bass', caption: 'Low, and one note at a time.', chords: [{ notes: [36] }] },
            { label: 'Chords', caption: 'The middle, where your ear hears harmony most clearly.', chords: [{ notes: [60, 63, 67] }] },
            { label: 'Bells', caption: 'High and sparse, so they sparkle over the rest.', chords: [{ notes: [84] }] },
            { label: 'Together', caption: 'All three at once. You can still pick each one out.', chords: [{ notes: [36, 60, 63, 67, 84] }] },
          ],
        },
      },
    ],
  },

  'd1-anchors': {
    title: 'Why these five notes',
    parts: [
      {
        heading: 'The song’s home',
        text: [
          'Most of this song is in **C minor**. That means C feels like home, and the other notes come from a family of seven called the C minor **scale**.',
          'Your five notes are the ones the song leans on most: C, E♭, G, B♭, and C again. Play them together and you get a rich, slightly sad chord.',
        ],
        figure: {
          kind: 'keys',
          sound: 'piano',
          options: [
            { label: 'Your five notes', caption: 'C, E♭, G, B♭ and the next C up.', chords: run(60, 63, 67, 70, 72) },
            { label: 'All together', caption: 'This chord is called C minor 7.', chords: [{ notes: [60, 63, 67, 70, 72] }] },
            { label: 'The whole scale', caption: 'C, D, E♭, F, G, A♭, B♭, then C again.', chords: run(60, 62, 63, 65, 67, 68, 70, 72) },
          ],
        },
      },
      {
        heading: 'Flats and sharps',
        text: ['E♭ is the black key just below E. The same key can also be called D♯, because it’s just above D. Which name you use depends on the key of the song.'],
      },
    ],
  },

  /* ---------- 2 Strings ---------- */

  'm2-f1': {
    title: 'What makes it sound like strings',
    parts: [
      {
        heading: 'One note is many notes',
        text: [
          'When a string plays a note, it also rings quietly at 2, 3, 4 and more times that pitch. Those extra pitches are **harmonics**. You don’t hear them separately. You hear them as the character of the sound, its **timbre**.',
          'A synth starts from simple waves with different harmonics. A saw wave has all of them, which is why it’s the starting point for strings and brass.',
        ],
        figure: {
          kind: 'sound',
          show: 'wave',
          notes: [60],
          dials: [],
          presets: [
            { label: 'Saw', patch: { wave: 'sawtooth' }, caption: 'Every harmonic. Bright and buzzy, good for strings and brass.' },
            { label: 'Square', patch: { wave: 'square' }, caption: 'Only the odd ones. Hollow, a bit like a clarinet.' },
            { label: 'Triangle', patch: { wave: 'triangle' }, caption: 'Odd ones again, but they fade fast. Soft and flute-like.' },
            { label: 'Sine', patch: { wave: 'sine' }, caption: 'No extra harmonics at all. The plainest sound there is.' },
          ],
        },
      },
      {
        heading: 'Why Z-Core?',
        text: ['STRINGS is a family of sounds. The tone type tells you how the FANTOM makes and edits the sound. **SN-A** models acoustic instruments with their own playing techniques. **Z-Core** gives you the volume envelope we need for the next step.'],
      },
      {
        heading: 'Why staccato',
        text: ['**Staccato** means short and separate. Fast notes need gaps between them, or they smear into a chord. The next page is about making those gaps.'],
      },
    ],
  },

  'm2-f2': {
    title: 'Attack, decay, sustain, release',
    parts: [
      {
        heading: 'The shape of a note',
        text: ['Every note has a shape: how it starts, how it holds, how it ends. On a synth you draw that shape with four knobs. It’s called an **envelope**.'],
        terms: [
          ['A, attack', 'How long it takes to reach full volume.'],
          ['D, decay', 'How long it takes to settle from that peak.'],
          ['S, sustain', 'How loud it stays while you hold the key. This one is a level, not a time.'],
          ['R, release', 'How long it takes to fade once you let go.'],
        ],
        figure: {
          kind: 'sound',
          show: 'envelope',
          notes: [61],
          dials: ['a', 'd', 's', 'r'],
          presets: [
            { label: 'Short strings', patch: { ...STRINGS, a: 0.05, d: 0.4, s: 0.45, r: 0.2 }, caption: 'Starts at once and gets out of the way. This is what you’re setting up.' },
            { label: 'Slow strings', patch: { ...STRINGS, a: 0.85, d: 0.5, s: 0.9, r: 0.75 }, caption: 'Same sound, slow attack. Now it swells in.' },
            { label: 'Pluck', patch: { ...STRINGS, a: 0, d: 0.42, s: 0, r: 0.4 }, caption: 'Sustain at zero, so it dies away even while you hold the key.' },
            { label: 'Organ', patch: { ...STRINGS, wave: 'square', a: 0, d: 0, s: 1, r: 0 }, caption: 'On, then off. Full sustain and no fade.' },
          ],
        },
      },
      {
        heading: 'Why AMP ENV',
        text: [
          'Amp is short for amplifier, so this envelope shapes volume. The buttons beside it point the same four knobs at pitch and at the filter. You’ll use the filter one later.',
        ],
      },
    ],
    tryIt: 'Turn [A] up a little, then play a fresh note. Repeat until you hear a swell. Turn it back down and play again.',
  },

  'm2-f3': {
    title: 'What the filter does',
    parts: [
      {
        heading: 'Cutoff takes away the top',
        text: [
          'The bars are the harmonics in a saw wave. The line is a **low-pass filter**: it lets low ones pass and turns down everything above the cutoff.',
          'Turn cutoff left and the sound gets darker, as if it moved behind a door. Nothing about the note changes, only its brightness.',
        ],
        figure: {
          kind: 'sound',
          show: 'filter',
          notes: [48, 55],
          dials: ['cutoff', 'res'],
          presets: [
            { label: 'Open', patch: { cutoff: 0.92 }, caption: 'Nearly everything gets through.' },
            { label: 'Warm', patch: { cutoff: 0.5 }, caption: 'The buzz is gone and the body is still there.' },
            { label: 'Closed', patch: { cutoff: 0.22 }, caption: 'Only the lowest harmonics are left.' },
            { label: 'Resonant', patch: { cutoff: 0.5, res: 0.75 }, caption: 'A peak right at the cutoff. Move the cutoff now and it sings.' },
          ],
        },
      },
      {
        heading: 'Resonance adds a peak',
        text: ['**Resonance** boosts the harmonics right at the cutoff. A touch adds an edge that helps strings cut through. A lot makes it whistle.'],
      },
    ],
    tryIt: 'Hold a chord, turn [RESONANCE] up halfway, then move [CUTOFF] slowly. You’re picking out harmonics one at a time.',
  },

  'd2-triads': {
    title: 'What makes a chord minor',
    parts: [
      {
        heading: 'Count the keys',
        text: [
          'These are all **triads**: three notes, stacked with gaps. Count every key, black and white, from one note to the next. One key is called a **semitone**.',
          'A minor chord is 3 then 4. A major chord is 4 then 3. Only the middle note moves, and the whole mood changes.',
        ],
        figure: {
          kind: 'keys',
          sound: 'strings',
          sharps: true,
          gaps: true,
          options: [
            { label: 'C♯ minor', caption: '3 then 4. Darker.', chords: [{ notes: [61, 64, 68] }] },
            { label: 'C♯ major', caption: '4 then 3. Brighter. Only the middle note moved.', chords: [{ notes: [61, 65, 68] }] },
            { label: 'G♯ minor', caption: '3 then 4 again, starting higher up.', chords: [{ notes: [68, 71, 75] }] },
          ],
        },
      },
      {
        heading: 'Why the drop works',
        text: [
          'At 0:16 every note falls by one semitone. The gaps stay 3 and 4, so it’s the same kind of chord, but your ear has settled into the old key and feels the floor move.',
          'That’s also why your hand keeps its shape and just slides.',
        ],
        figure: {
          kind: 'keys',
          sound: 'strings',
          sharps: true,
          options: [
            {
              label: 'Hear the drop',
              caption: 'Two bars of the old home, then the new one.',
              chords: [
                { name: 'C♯m', notes: [61, 64, 68] },
                { name: 'G♯m', notes: [68, 71, 75] },
                { name: 'C♯m', notes: [61, 64, 68] },
                { name: 'Cm', notes: [60, 63, 67] },
              ],
            },
          ],
        },
      },
    ],
    tryIt: 'Play any minor chord with your right hand, then slide the whole shape one key left. It works from anywhere.',
  },

  'd2-ostinato': {
    title: 'A pattern that won’t sit still',
    parts: [
      {
        heading: 'Ostinato',
        text: [
          'A short pattern repeated over and over is an **ostinato**, Italian for stubborn. Because it never changes, you stop following it and start feeling it.',
        ],
      },
      {
        heading: 'Where the tension is',
        text: [
          'Musicians number notes by their distance from home. Here C♯ is 1, the **root**. G♯ is 5, which is stable. E is ♭3, the note that makes it minor.',
          'D♯ is 2. It sits right beside both 1 and ♭3 and wants to move to one of them. Passing over it again and again is what keeps this line restless.',
        ],
        figure: {
          kind: 'keys',
          sound: 'strings',
          sharps: true,
          options: [
            { label: 'With the 2', caption: 'The line as you play it.', chords: run(61, 68, 73, 75, 76, 75, 73, 68) },
            { label: 'Without it', caption: 'Only notes from the chord. It’s pretty, and much calmer.', chords: run(61, 68, 73, 76, 73, 68) },
            { label: 'Stuck on the 2', caption: 'Stop here and it feels unfinished.', chords: run(61, 68, 73, 75) },
          ],
        },
      },
    ],
  },

  /* ---------- 3 Drums ---------- */

  'm3-f1': {
    title: 'How a synth makes a drum',
    parts: [
      {
        heading: 'Tone, noise and a fast envelope',
        text: [
          'Electronic drums use the ideas you’ve already met. A kick is a sine wave whose pitch drops very fast. A hi-hat is **noise**, every frequency at once, with the lows filtered out and an envelope that shuts almost at once.',
          'A snare is both: a short tone for the skin, and noise for the wires underneath.',
        ],
        figure: {
          kind: 'rhythm',
          bpm: 110,
          options: [
            { label: 'Kick', caption: 'A falling sine. The first instant is the click, the rest is the thump.', rows: [KICK] },
            { label: 'Snare', caption: 'A tone plus a burst of noise.', rows: [SNARE] },
            { label: 'Hi-hat', caption: 'High noise, cut very short.', rows: [HATS] },
            { label: 'Low tom', caption: 'Like the kick, but slower to fall, so you hear the pitch.', rows: [{ ...TOM, steps: [1, 9] }] },
          ],
        },
      },
    ],
    tryIt: 'Play the lowest keys one at a time and name each drum’s recipe: tone, noise, or both.',
  },

  'm3-f3': {
    title: 'Why this beat drives',
    parts: [
      {
        heading: 'Three layers, three jobs',
        text: [
          'The kick lands on every beat, a pattern called **four on the floor**. It gives the pulse.',
          'The snare answers on beats 2 and 4. That’s the **backbeat**, and it’s what makes you nod. The hats fill the space between so the beat keeps rolling forward.',
        ],
        figure: {
          kind: 'rhythm',
          bpm: 123,
          options: [
            { label: 'Pulse', caption: 'Kick alone. Steady, but it doesn’t go anywhere.', rows: [KICK] },
            { label: 'Add backbeat', caption: 'Now it has a front and a back.', rows: [KICK, SNARE] },
            { label: 'Add hats', caption: 'Eighth notes pull you from beat to beat.', rows: [KICK, SNARE, HATS] },
            { label: 'Add toms', caption: 'Steps 14 to 16 lead into the next bar.', rows: [KICK, SNARE, HATS, TOM] },
          ],
        },
      },
      {
        heading: 'Syncopation',
        text: [
          'Hits that fall between the main beats are **syncopated**. The three toms at the end start just after beat 4, so they lean into the next bar and make its first hit feel bigger.',
        ],
      },
    ],
    tryIt: 'Move the last three toms one step earlier and listen. The push into beat 1 gets weaker.',
  },

  'm3-f4': {
    title: 'Making a moment feel big',
    parts: [
      {
        heading: 'Contrast does the work',
        text: [
          'A big hit isn’t only loud. It’s bigger than what came just before. Producers often take something away for the last beat or bar, so the return feels huge.',
          'The busy bit that announces a change is a **fill**. Listeners expect changes every 4 or 8 bars, so a fill at the end of a group tells them one is coming.',
        ],
        figure: {
          kind: 'rhythm',
          bpm: 123,
          options: [
            { label: 'No warning', caption: 'The bar just repeats.', rows: [KICK, SNARE, HATS] },
            { label: 'Fill', caption: 'Toms on the last four steps point at the next bar.', rows: [KICK, SNARE, HATS, { ...TOM, steps: [13, 14, 15, 16] }] },
            {
              label: 'Drop out, then fill',
              caption: 'Take away the kick and hats first, and the same fill hits harder.',
              rows: [{ ...KICK, steps: [1, 5] }, { ...SNARE, steps: [5] }, { ...HATS, steps: [1, 3, 5, 7] }, { ...TOM, steps: [13, 14, 15, 16] }],
            },
          ],
        },
      },
    ],
  },

  /* ---------- 4 Bass ---------- */

  'm4-f1': {
    title: 'Inside an analog synth',
    parts: [
      {
        heading: 'Start with too much, then carve',
        text: [
          'The SH-101 and the JUPITER-8 both use **subtractive synthesis**. An oscillator makes a wave full of harmonics, a filter removes some, and an amplifier shapes the volume.',
          'Nearly every synth panel follows that order. Once you can find these three parts, you can find your way round almost any of them.',
        ],
        figure: {
          kind: 'chain',
          links: [
            { name: 'Oscillator', text: 'Pitch and wave' },
            { name: 'Filter', text: 'Brightness' },
            { name: 'Amplifier', text: 'Volume' },
            { name: 'Effects', text: 'Space and colour' },
          ],
        },
      },
      {
        heading: 'Which wave for bass',
        text: [
          'A saw gives an edge that small speakers can play. A square sounds rounder and hollower. Try both through the same filter.',
          '**ACB** stands for Analog Circuit Behavior. Rather than play back a recording, it models how the parts of the original circuit behave and affect each other.',
        ],
        figure: {
          kind: 'sound',
          show: 'filter',
          notes: [36],
          dials: ['cutoff', 'res', 'detune'],
          presets: [
            { label: 'Saw bass', patch: BASS, caption: 'Edge and weight.' },
            { label: 'Square bass', patch: { ...BASS, wave: 'square' }, caption: 'Every second bar is missing. That’s the hollow sound.' },
            { label: 'Sub', patch: { ...BASS, wave: 'sine', sweep: 0, cutoff: 0.6, s: 1 }, caption: 'One harmonic. You feel it more than hear it, and a phone may not play it at all.' },
          ],
        },
      },
    ],
  },

  'm4-f3': {
    title: 'Letting the filter play itself',
    parts: [
      {
        heading: 'Your hand, or an envelope',
        text: [
          'You’ve met cutoff and resonance. Turning cutoff by hand gives one long sweep across many notes.',
          'An envelope can do it for you on every single note. The filter snaps open, then closes as the note settles. That’s the “bow” at the front of a classic synth bass.',
        ],
        figure: {
          kind: 'sound',
          show: 'envelope',
          notes: [36],
          dials: ['cutoff', 'res', 'sweep', 'd'],
          presets: [
            { label: 'No envelope', patch: { ...BASS, sweep: 0 }, caption: 'Flat. The brightness never changes.' },
            { label: 'Round', patch: BASS, caption: 'The filter opens and closes on each note.' },
            { label: 'Squelch', patch: { ...BASS, cutoff: 0.15, res: 0.8, sweep: 0.75, d: 0.5, s: 0.1 }, caption: 'Low cutoff, high resonance, lots of envelope. That’s acid.' },
            { label: 'Slow bloom', patch: { ...BASS, sweep: 0.6, a: 0.75, d: 0.7, s: 0.8, r: 0.5 }, caption: 'A slow attack turns the same idea into a rise.' },
          ],
        },
      },
      {
        heading: 'How steep the filter is',
        text: [
          'Filters differ in how quickly they cut. A 12 dB filter turns sound down by 12 dB for each octave above the cutoff. A 24 dB filter is twice as steep, so it sounds darker and more solid at the same setting.',
          'An **octave** is a doubling of frequency. There’s more on that in the octave bounce.',
        ],
      },
    ],
    tryIt: 'Press [FILTER ENV], set [A] to zero and [S] low, then turn [D] while you repeat a low C.',
  },

  'd4-roots': {
    title: 'Why G pulls you back to C',
    parts: [
      {
        heading: 'Home, away, and back',
        text: [
          'Chords are named with Roman numerals by how far they are from home. In C minor, C is **i**, B♭ is **♭VII** and G is **V**. Small numerals mean minor chords, capitals mean major.',
          'Home is called the **tonic**. V is the **dominant**, and it creates the strongest pull back.',
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          options: [
            {
              label: 'Through B♭',
              caption: 'Open and heroic. It steps home without much urgency.',
              chords: [
                { name: 'Cm', role: 'i', notes: [48, 60, 63, 67] },
                { name: 'B♭', role: '♭VII', notes: [46, 58, 62, 65] },
                { name: 'Cm', role: 'i', notes: [48, 60, 63, 67] },
              ],
            },
            {
              label: 'Through G',
              caption: 'Much more pull. The last chord feels like an arrival.',
              chords: [
                { name: 'Cm', role: 'i', notes: [48, 60, 63, 67] },
                { name: 'G', role: 'V', notes: [43, 59, 62, 67] },
                { name: 'Cm', role: 'i', notes: [48, 60, 63, 67] },
              ],
            },
            {
              label: 'Stop on G',
              caption: 'Left hanging. That’s the tension the bass is playing with.',
              chords: [
                { name: 'Cm', role: 'i', notes: [48, 60, 63, 67] },
                { name: 'B♭', role: '♭VII', notes: [46, 58, 62, 65] },
                { name: 'G', role: 'V', notes: [43, 59, 62, 67] },
              ],
            },
          ],
        },
      },
      {
        heading: 'The note that does the pulling',
        text: [
          'The G chord contains a B, one semitone below C. A note that close wants to finish the step. It’s called the **leading note**.',
          'The C minor scale has B♭ instead, which is two semitones away and pulls less. The song borrows B just for this moment.',
        ],
      },
    ],
  },

  'd4-octave': {
    title: 'Why octaves sound like the same note',
    parts: [
      {
        heading: 'Simple ratios',
        text: [
          'Low C vibrates about 65 times a second. The C above it vibrates about 131 times, exactly double. Every harmonic of the higher note is already inside the lower one, so your ear files them under one name.',
          'A **fifth**, like C to G, is close to a 3 to 2 ratio. Many harmonics line up, so it sounds strong and open. Neighbouring keys barely line up at all, and they grind.',
        ],
        figure: {
          kind: 'keys',
          sound: 'bass',
          gaps: true,
          options: [
            { label: 'Octave', caption: '12 keys apart. 2 to 1.', chords: [{ notes: [36, 48] }] },
            { label: 'Fifth', caption: '7 keys apart. About 3 to 2.', chords: [{ notes: [36, 43] }] },
            { label: 'Fourth', caption: '5 keys apart. About 4 to 3, a fifth turned upside down.', chords: [{ notes: [43, 48] }] },
            { label: 'Semitone', caption: 'Next-door keys. Hear them beat against each other.', chords: [{ notes: [47, 48] }] },
          ],
        },
      },
      {
        heading: 'Why bass lines love them',
        text: ['An octave jump adds rhythm and movement without changing the harmony. You get energy, and the chord above stays exactly as clear.'],
      },
    ],
  },

  /* ---------- 5 Chords ---------- */

  'm5-f1': {
    title: 'Why layers sound huge',
    parts: [
      {
        heading: 'Slightly wrong is wider',
        text: [
          'Two identical sounds just get louder. Two that differ by a hair drift in and out of step, and your ear hears a group instead of one player. That’s **detune**, measured in **cents**. There are 100 cents in a semitone.',
          'A real choir does this by itself, because no two people sing quite the same pitch.',
        ],
        figure: {
          kind: 'sound',
          show: 'detune',
          notes: [57],
          dials: ['detune'],
          presets: [
            { label: 'In tune', patch: { cutoff: 0.6, detune: 0, a: 0.4, r: 0.4 }, caption: 'Still and a little flat.' },
            { label: 'A hair apart', patch: { cutoff: 0.6, detune: 0.22, a: 0.4, r: 0.4 }, caption: 'Slow, gentle movement. This is a pad.' },
            { label: 'Wide', patch: { cutoff: 0.6, detune: 0.7, a: 0.4, r: 0.4 }, caption: 'Thick and lively. Lovely for a lead, tiring on a chord.' },
            { label: 'Too far', patch: { cutoff: 0.6, detune: 1, a: 0.4, r: 0.4 }, caption: 'Now it’s just sour.' },
          ],
        },
      },
      {
        heading: 'Give each layer a job',
        text: [
          'Good layers don’t compete. Here the pad supplies body in the low middle, and the choir supplies air and a human edge on top.',
          'You can split the job by time as well. A sound with a quick attack marks the start of the chord, and a slow one fills in behind it.',
        ],
      },
    ],
    tryIt: 'Switch [ZONE ON 5] off and on while you hold a chord. Listen for what goes missing, not for what gets quieter.',
  },

  'm5-f2': {
    title: 'Why low chords turn to mud',
    parts: [
      {
        heading: 'Close notes need height',
        text: [
          'A triad that’s clear in the middle of the piano is a growl at the bottom. Down low, the harmonics of neighbouring notes crowd together and beat against each other.',
          'So the usual shape is wide at the bottom and close at the top. One bass note or an octave down low, the full chord above middle C. The split makes that happen by itself.',
        ],
        figure: {
          kind: 'keys',
          sound: 'strings',
          options: [
            { label: 'Low triad', caption: 'Right notes, muddy sound.', chords: [{ notes: [36, 39, 43] }] },
            { label: 'High triad', caption: 'The same chord two octaves up. Clear, but thin.', chords: [{ notes: [60, 63, 67] }] },
            { label: 'Spread out', caption: 'Root down low, chord up high. Clear and full.', chords: [{ notes: [36, 60, 63, 67] }] },
          ],
        },
      },
      {
        heading: 'Voicing',
        text: ['Choosing which octave each note goes in, and which notes to double, is called **voicing**. Same chord, very different feeling.'],
      },
    ],
  },

  'm5-f3': {
    title: 'How to balance a mix',
    parts: [
      {
        heading: 'Your ears aren’t a ruler',
        text: [
          'Loudness is measured in **decibels**. A change of 1 dB is barely noticeable. It takes around 10 dB to sound twice as loud.',
          'Your ears are also less sensitive to deep bass at low volume. Set the balance quietly on small speakers, and the bass will be too loud in a big room.',
        ],
      },
      {
        heading: 'Masking',
        text: [
          'When two sounds share a range, the louder one hides the other. That’s **masking**. Turning the hidden one up starts a fight you can’t win.',
          'Better moves are to shift one up an octave, close its filter a little, or place it to one side. Then both can stay quieter and still be heard.',
        ],
      },
    ],
    tryIt: 'Pull all the sliders down. Bring up the bass, then the pad until it just touches it, then the choir until you’d miss it if it went.',
  },

  'd5-swell': {
    title: 'Two chords, one finger apart',
    parts: [
      {
        heading: 'Shared notes',
        text: [
          'C minor is C, E♭, G. A♭ major is A♭, C, E♭. They share two notes out of three, so only your little finger has to move, by one semitone.',
          'Shared notes make a change smooth. The sound seems to change colour instead of moving.',
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          options: [
            {
              label: 'One note moves',
              caption: 'G slides up to A♭. The mood lifts, and nothing jumps.',
              chords: [
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
                { name: 'A♭', role: '♭VI', notes: [60, 63, 68] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
              ],
            },
            {
              label: 'Everything moves',
              caption: 'The same two chords played as jumping blocks. It’s correct, and clumsy.',
              chords: [
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
                { name: 'A♭', role: '♭VI', notes: [68, 72, 75] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
              ],
            },
          ],
        },
      },
      {
        heading: 'Why ♭VI feels like a held breath',
        text: [
          'A♭ is a major chord inside a minor key, so it glows without sounding like an arrival. Film scores often use i to ♭VI for wonder and distance.',
          'Under it, the choir rises. Harmony and volume are telling the same story.',
        ],
      },
    ],
  },

  'd5-main-chords': {
    title: 'Making chords move like a melody',
    parts: [
      {
        heading: 'Inversions',
        text: [
          'A triad doesn’t have to start on its root. Put a different note at the bottom and you have an **inversion**. It’s still the same chord.',
          'Your G chord is B, D, G. It starts on the third, so it’s in **first inversion**. Played that way, B sits right next to the C it’s about to become.',
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          gaps: true,
          options: [
            { label: 'G, root position', caption: 'G, B, D. 4 then 3.', chords: [{ notes: [55, 59, 62] }] },
            { label: 'First inversion', caption: 'B, D, G. The one you’re playing.', chords: [{ notes: [59, 62, 67] }] },
            { label: 'Second inversion', caption: 'D, G, B. A bit less settled.', chords: [{ notes: [62, 67, 71] }] },
          ],
        },
      },
      {
        heading: 'Voice leading',
        text: [
          'Think of the three notes as three singers. **Voice leading** means giving each one the smallest sensible step to the next chord.',
          'From G back to Cm, one singer holds G, one moves D up to E♭, and one moves B up to C. Two tiny steps and a held note.',
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          options: [
            {
              label: 'Your version',
              caption: 'Close steps. It sounds sung.',
              chords: [
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
                { name: 'B♭', role: '♭VII', notes: [58, 62, 65] },
                { name: 'G', role: 'V', notes: [59, 62, 67] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
              ],
            },
            {
              label: 'All root position',
              caption: 'Same chords, but the hand jumps and the line breaks up.',
              chords: [
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
                { name: 'B♭', role: '♭VII', notes: [58, 62, 65] },
                { name: 'G', role: 'V', notes: [55, 59, 62] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
              ],
            },
          ],
        },
      },
    ],
    tryIt: 'Play Cm, then find B♭ without looking, moving each finger as little as you can. There’s more than one good answer.',
  },

  /* ---------- 6 Melody ---------- */

  'm6-f1': {
    title: 'Building brass and bells',
    parts: [
      {
        heading: 'Brass is a filter trick',
        text: [
          'Blow a trumpet harder and it gets brighter as well as louder. A synth copies that by opening the filter as the note swells.',
          'So the recipe is a saw wave, a slightly soft attack, and an envelope that pushes the cutoff up. If there’s no filter movement, it just sounds like strings.',
        ],
        figure: {
          kind: 'sound',
          show: 'envelope',
          notes: [60, 67, 72],
          dials: ['a', 'cutoff', 'sweep', 'detune'],
          presets: [
            { label: 'Synth brass', patch: BRASS, caption: 'The filter opens over a short attack. That’s the “bwah”.' },
            { label: 'Filter still', patch: { ...BRASS, sweep: 0, cutoff: 0.62 }, caption: 'Same wave and volume shape. The brass has gone.' },
            { label: 'Soft horn', patch: { ...BRASS, a: 0.6, sweep: 0.35, detune: 0.1 }, caption: 'Slower and less bright, like a horn section further back.' },
            { label: 'Stab', patch: { ...BRASS, a: 0.15, d: 0.4, s: 0.2, sweep: 0.75 }, caption: 'Quick and punchy.' },
          ],
        },
      },
      {
        heading: 'Bells break the pattern',
        text: [
          'A string’s harmonics are neat multiples: 2, 3, 4 times the pitch. A bell’s are not. They land in between, and that mismatch is what your ear hears as metal. The word is **inharmonic**.',
          'Subtractive synths find this hard. **FM synthesis**, where one wave wobbles another very fast, does it easily, which is why bells were all over the records of the 1980s.',
        ],
      },
    ],
    tryIt: 'Select the brass, press [FILTER ENV] and turn [A] up. Listen for the point where a stab becomes a swell.',
  },

  'm6-f3': {
    title: 'Vibrato, and moving things on purpose',
    parts: [
      {
        heading: 'A wave too slow to hear',
        text: [
          'Vibrato is pitch wobbling up and down. A synth does it with a **low frequency oscillator**, or **LFO**: a wave that’s far too slow to hear as a note, used to move something else.',
          'Singers tend to sit around 5 to 7 wobbles a second. Slower sounds seasick, faster sounds nervous.',
        ],
        figure: {
          kind: 'sound',
          show: 'vibrato',
          notes: [72],
          dials: ['rate', 'depth'],
          presets: [
            { label: 'None', patch: { ...BRASS, depth: 0 }, caption: 'Straight. Good for fast notes.' },
            { label: 'Singing', patch: { ...BRASS, rate: 0.77, depth: 0.3 }, caption: 'Enough to feel alive on a long note.' },
            { label: 'Seasick', patch: { ...BRASS, rate: 0.35, depth: 0.7 }, caption: 'Slow and deep.' },
            { label: 'Nervous', patch: { ...BRASS, rate: 0.97, depth: 0.5 }, caption: 'Fast enough to turn into a texture.' },
          ],
        },
      },
      {
        heading: 'Sources and destinations',
        text: [
          'This is the big idea in sound design. Something moves, a **source**, and something gets moved, a **destination**. Any source can drive any destination.',
        ],
        terms: [
          ['LFO to pitch', 'Vibrato'],
          ['LFO to volume', 'Tremolo'],
          ['LFO to cutoff', 'Wobble, or a slow wah'],
          ['Envelope to cutoff', 'The brass “bwah” and the bass “bow”'],
          ['Your hand to any of them', 'Expression: the lever, aftertouch, how hard you play'],
        ],
      },
    ],
    tryIt: 'Play a long note straight, and only push the [PITCH/MOD] lever halfway through it. Late vibrato sounds like a person.',
  },

  'd6-phrase1': {
    title: 'What makes a tune memorable',
    parts: [
      {
        heading: 'Leap, then settle',
        text: [
          'G up to C is a **perfect fourth**, five keys. It goes from 5 to 1, so it announces home in two notes. Plenty of fanfares and anthems begin with this same jump.',
          'After a leap, melodies tend to turn back and fill in the space. This one drops through G and F before it climbs again.',
        ],
        figure: {
          kind: 'keys',
          sound: 'brass',
          gaps: true,
          options: [
            { label: 'Fourth', caption: 'The leap in this tune. 5 keys.', chords: [{ notes: [67] }, { notes: [72] }] },
            { label: 'A step instead', caption: 'B♭ to C, 2 keys. It’s smooth, and nobody turns their head.', chords: [{ notes: [70] }, { notes: [72] }] },
            { label: 'Octave', caption: 'C to C, 12 keys. Bigger, but harder to sing.', chords: [{ notes: [60] }, { notes: [72] }] },
          ],
        },
      },
      {
        heading: 'Strong notes sit in the chord',
        text: [
          'The long notes are C over a C minor chord, and B♭ over a B♭ chord. Each one is the root of the chord beneath it, which is why they feel so solid.',
          'The quick notes between them are free to wander. That’s a good rule for writing your own: long notes from the chord, short notes from the scale.',
        ],
      },
    ],
    tryIt: 'Hold a C minor chord in your left hand and make up a tune. Land the long notes on C, E♭ or G.',
  },

  'd6-phrase2': {
    title: 'One key, several scales',
    parts: [
      {
        heading: 'Minor has moving parts',
        text: [
          'This phrase uses A and B, but the plain C minor scale has A♭ and B♭. That isn’t a mistake. In minor, notes 6 and 7 are often raised on the way up to make the climb smoother.',
          'The first five notes never change. Your ear knows it’s minor from the E♭.',
        ],
        figure: {
          kind: 'keys',
          sound: 'brass',
          options: [
            { label: 'Natural', caption: 'A♭ and B♭. Plain, a little solemn.', chords: run(60, 62, 63, 65, 67, 68, 70, 72) },
            { label: 'Dorian', caption: 'A and B♭. Minor with some light in it. The middle of this phrase lives here.', chords: run(60, 62, 63, 65, 67, 69, 70, 72) },
            { label: 'Harmonic', caption: 'A♭ and B. A wide gap, then a strong pull up to C.', chords: run(60, 62, 63, 65, 67, 68, 71, 72) },
            { label: 'Melodic', caption: 'A and B. The smoothest way up to C.', chords: run(60, 62, 63, 65, 67, 69, 71, 72) },
          ],
        },
      },
      {
        heading: 'Why it ends on B',
        text: [
          'B is the leading note you met in the bass lesson. Here it’s in the tune, over the G chord it belongs to. Ending a phrase on it leaves a question open, and the next C answers it.',
        ],
      },
    ],
  },

  'd6-twohands': {
    title: 'Two notes can imply a chord',
    parts: [
      {
        heading: 'What your ear fills in',
        text: [
          'You’re only playing two notes, yet you hear harmony. Your ear takes the bass as the root and works out the rest from the distance to the tune.',
          'A fifth or an octave sounds open, with no major or minor in it. A **third** decides the mood. G with B on top is instantly major.',
        ],
        figure: {
          kind: 'keys',
          sound: 'brass',
          options: [
            { label: 'C + G', caption: 'A fifth, plus an octave. Strong and neutral.', chords: [{ notes: [48, 67] }] },
            { label: 'C + E♭', caption: 'A minor third. Now it has a mood.', chords: [{ notes: [48, 63] }] },
            { label: 'G + B', caption: 'A major third, with that leading note on top.', chords: [{ notes: [43, 71] }] },
            { label: 'B♭ + B♭', caption: 'Two octaves of the same note. Bold and bare.', chords: [{ notes: [46, 70] }] },
          ],
        },
      },
      {
        heading: 'Ways two hands can move',
        text: ['Listen to the direction of each hand.'],
        terms: [
          ['Together', 'Both go the same way. Powerful, but the parts merge.'],
          ['One holds', 'The left stays while the right leaps. All your attention goes to the tune.'],
          ['Opposite', 'One rises as the other falls. The richest of the three: that’s G in the left and B in the right.'],
        ],
      },
    ],
  },

  /* ---------- 7 Finale ---------- */

  'm7-f1': {
    title: 'Building a space',
    parts: [
      {
        heading: 'What reverb is made of',
        text: ['Clap in a hall. You hear the clap, then a few separate echoes from the nearest walls, then thousands more blurring into a tail. A reverb gives you control of each part.'],
        terms: [
          ['Pre-delay', 'The gap before the room answers. A little keeps the note clear in front of a big space.'],
          ['Early reflections', 'The first echoes. They tell your ear how big the room is.'],
          ['Reverb time', 'How long the tail takes to fall by 60 dB, which is almost to silence.'],
          ['Damping', 'How fast the high end fades. Soft furnishings soak it up, stone doesn’t.'],
        ],
        figure: {
          kind: 'sound',
          show: 'room',
          notes: [67, 71, 74],
          dials: ['room', 'tail'],
          presets: [
            { label: 'Dry', patch: { ...BELL, room: 0 }, caption: 'No room at all. Close, and a bit bare.' },
            { label: 'Small room', patch: { ...BELL, room: 0.35, tail: 0.25 }, caption: 'You notice the place more than the reverb.' },
            { label: 'Big hall', patch: { ...BELL, room: 0.5, tail: 0.82 }, caption: 'About 4.5 seconds, as on this page.' },
            { label: 'Too much', patch: { ...BELL, room: 1, tail: 1 }, caption: 'Lovely alone. In a mix it buries everything.' },
          ],
        },
      },
      {
        heading: 'Why it’s a send',
        text: [
          'An **insert** effect sits in the path of one sound. A **send** passes a copy of many sounds to one shared effect. Sharing one hall puts all the instruments in the same place.',
          'It also gives you depth. More send moves a sound further back, less brings it forward. The bass stays dry because a long, low tail would fill in the gaps that make it punch.',
        ],
      },
    ],
    tryIt: 'Play one short chord and count until it’s gone. Then halve the reverb time and do it again. Which one fits between two chords at 123?',
  },

  'd7-bsection': {
    title: 'Same notes, brighter home',
    parts: [
      {
        heading: 'Relative keys',
        text: [
          'C minor and E♭ major use exactly the same seven notes. They’re **relatives**. What changes is which note feels like home.',
          'So the song can turn bright without anything foreign arriving. It just starts treating E♭ as the centre.',
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          options: [
            { label: 'C minor', caption: 'C to C.', chords: run(60, 62, 63, 65, 67, 68, 70, 72) },
            { label: 'E♭ major', caption: 'The same keys, E♭ to E♭. Hear the sun come out.', chords: run(63, 65, 67, 68, 70, 72, 74, 75) },
          ],
        },
      },
      {
        heading: 'The borrowed chord',
        text: [
          'Number the lift from its new home, E♭. The chords are I, ♭VII, I, V, IV, vi. All of them belong to E♭ major except one.',
          'D♭ is borrowed from a neighbouring scale, **Mixolydian**, which is major with a lowered 7. Dropping a whole step to ♭VII and back is an anthem sound. It’s wide and proud, and less polite than V.',
          'It ends on vi, C minor. The old home is still there, seen from a new side.',
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          options: [
            {
              label: 'The lift',
              caption: 'With D♭, the borrowed chord.',
              chords: [
                { name: 'E♭', role: 'I', notes: [63, 67, 70] },
                { name: 'D♭', role: '♭VII', notes: [61, 65, 68] },
                { name: 'E♭', role: 'I', notes: [63, 67, 70] },
                { name: 'B♭', role: 'V', notes: [62, 65, 70] },
                { name: 'A♭', role: 'IV', notes: [60, 63, 68] },
                { name: 'Cm', role: 'vi', notes: [60, 63, 67] },
              ],
            },
            {
              label: 'Without borrowing',
              caption: 'B♭ in place of D♭. Neater, and it loses the swagger.',
              chords: [
                { name: 'E♭', role: 'I', notes: [63, 67, 70] },
                { name: 'B♭', role: 'V', notes: [62, 65, 70] },
                { name: 'E♭', role: 'I', notes: [63, 67, 70] },
                { name: 'B♭', role: 'V', notes: [62, 65, 70] },
                { name: 'A♭', role: 'IV', notes: [60, 63, 68] },
                { name: 'Cm', role: 'vi', notes: [60, 63, 67] },
              ],
            },
          ],
        },
      },
    ],
    tryIt: 'Play E♭ to D♭ and back, then try the same move from another major chord. Down two keys, same shape.',
  },

  'd7-finale': {
    title: 'Arriving somewhere new',
    parts: [
      {
        heading: 'The pivot',
        text: [
          'Changing key for good is called **modulation**. The smoothest way is through a **pivot chord**, one that makes sense in both keys.',
          'Here it’s G major. In C minor it’s V, the chord that always sent you home to C. This time the music stays on it, and Bm and D arrive to confirm that G is now home.',
        ],
        figure: {
          kind: 'keys',
          sound: 'bell',
          options: [
            {
              label: 'The song’s ending',
              caption: 'The numerals switch from C minor to G major at the pivot.',
              chords: [
                { name: 'E♭', role: '♭III', notes: [63, 67, 70] },
                { name: 'B♭', role: '♭VII', notes: [62, 65, 70] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
                { name: 'G', role: 'V = I', notes: [59, 62, 67] },
                { name: 'Bm', role: 'iii', notes: [59, 62, 66] },
                { name: 'D', role: 'V', notes: [57, 62, 66] },
                { name: 'G', role: 'I', notes: [67, 71, 74] },
              ],
            },
            {
              label: 'If it went home',
              caption: 'The same start, but G does its usual job. Darker, and expected.',
              chords: [
                { name: 'E♭', role: '♭III', notes: [63, 67, 70] },
                { name: 'B♭', role: '♭VII', notes: [62, 65, 70] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
                { name: 'G', role: 'V', notes: [59, 62, 67] },
                { name: 'Cm', role: 'i', notes: [60, 63, 67] },
              ],
            },
          ],
        },
      },
      {
        heading: 'Why it feels like sunrise',
        text: [
          'The old colours drop out one by one. B♭ becomes B, E♭ gives way to D, and F becomes F♯. By then nothing dark is left.',
          'Look at how gently your hand gets there. From G to Bm one finger moves, and from Bm to D one finger moves. The harmony travels a long way while the hand hardly travels at all.',
        ],
        terms: [
          ['G to Bm', 'B and D stay. G moves to F♯.'],
          ['Bm to D', 'D and F♯ stay. B moves to A.'],
          ['D to G', 'V to I. The strongest arrival there is.'],
        ],
      },
      {
        heading: 'Height matters too',
        text: ['The last G sits higher than anything before it in this climb, and it’s in root position. Register, harmony and reverb all open up at the same moment.'],
      },
    ],
    tryIt: 'Play Cm, G, Cm. Then play Cm, G, D, G. Same second chord, and a different ending each time.',
  },

  /* ---------- 8 Whole song ---------- */

  'm8-listen': {
    title: 'Design any sound in this song',
    parts: [
      {
        heading: 'Listen in this order',
        text: ['When you want to copy a sound, ask the same five questions every time. Each one points at a part of the synth you already know.'],
        terms: [
          ['How does it start and end?', 'The amp envelope'],
          ['Is it bright, dark or hollow?', 'The wave and the cutoff'],
          ['Does the brightness move?', 'An envelope or your hand on the filter'],
          ['Is it still, or alive?', 'Detune and vibrato'],
          ['How far away is it?', 'Reverb'],
        ],
      },
      {
        heading: 'A whole synth to try it on',
        text: [
          'Every sound here is one wave through the same controls. Start from one of them, change a single dial, and listen before you touch the next.',
          'Then try getting from the bass to the pad using only the dials.',
        ],
        figure: {
          kind: 'sound',
          show: 'envelope',
          notes: [48, 55, 60],
          dials: ['a', 'd', 's', 'r', 'cutoff', 'res', 'sweep', 'detune', 'rate', 'depth', 'room', 'tail'],
          presets: [
            { label: 'Strings', patch: { ...STRINGS, d: 0.4, s: 0.45 }, caption: 'Quick start, medium brightness, slight detune.' },
            { label: 'Bass', patch: BASS, caption: 'Dark, dry, with the envelope snapping the filter.' },
            { label: 'Pad', patch: PAD, caption: 'Slow in, slow out, wide and roomy.' },
            { label: 'Brass', patch: BRASS, caption: 'The filter opens with the attack.' },
            { label: 'Bell', patch: BELL, caption: 'Instant start, no sustain, long fade in a hall.' },
          ],
        },
      },
    ],
  },

  'm8-f1': {
    title: 'Tight, loose and swung',
    parts: [
      {
        heading: 'What quantize does',
        text: [
          '**Quantize** moves each note you record to the nearest line on a grid. At 1/16, the lines at 123 are about 122 milliseconds apart, so anything you play lands within 61 of the right place.',
          'Play more than that early or late and it snaps to the wrong line. Slowing down to record gives you more room, because the lines move further apart.',
        ],
      },
      {
        heading: 'Feel is in the misses',
        text: [
          'Perfect timing suits this song’s machine pulse. Elsewhere, small consistent offsets are the whole style. **Swing** delays every second sixteenth. Random looseness sounds human up to a point, then just sounds late.',
        ],
        figure: {
          kind: 'rhythm',
          bpm: 96,
          options: [
            { label: 'On the grid', caption: 'Every sixteenth exactly in place.', rows: [KICK, SNARE, SIXTEENTHS] },
            { label: 'Swung', caption: 'The off sixteenths arrive late, by the same amount each time.', swing: 0.33, rows: [KICK, SNARE, SIXTEENTHS] },
            { label: 'Loose', caption: 'Up to 25 milliseconds late, at random. Relaxed.', loose: 25, rows: [KICK, SNARE, SIXTEENTHS] },
            { label: 'Too loose', caption: 'Up to 90. Now it’s a mistake.', loose: 90, rows: [KICK, SNARE, SIXTEENTHS] },
          ],
        },
      },
    ],
    tryIt: 'Record the bass once with Input Quantize at 1/16 and once with it off. Keep whichever makes you move.',
  },

  'm8-f2': {
    title: 'How the song holds your attention',
    parts: [
      {
        heading: 'Every section changes something',
        text: [
          'Repeat a section exactly and people drift off. Change everything and they’re lost. The balance is to keep most things and change one or two.',
        ],
        terms: [
          ['Intro, 0:00', 'Racing strings, tense and high in C♯ minor.'],
          ['Pulse, 0:16', 'Drops to C minor. Bass arrives, so the low end opens.'],
          ['Swell, 1:02', 'A♭ and a rising choir. Everything points at what’s coming.'],
          ['Tower, 1:10', 'The tune and the full chords arrive together.'],
          ['Lift, 1:46', 'E♭ major. New home, same instruments.'],
          ['Finale, 2:16', 'G major and a long fade. Space takes over from rhythm.'],
        ],
      },
      {
        heading: 'Four dials for energy',
        text: [
          'An arrangement mostly moves four things: how many parts are playing, how wide a range they cover, how busy the rhythm is, and how bright the sound is.',
          'A build turns them up one at a time. A drop turns several up at once. Try to name which ones move at each group you make.',
        ],
      },
    ],
    tryIt: 'Make one extra group with the drums taken out, put it just before Tower, and see whether 1:10 hits harder.',
  },

  'd8-medley-cue': {
    title: 'The whole journey on one map',
    parts: [
      {
        heading: 'Four homes',
        text: [
          'The song settles in four places, and each move uses a different trick you’ve now played.',
        ],
        terms: [
          ['C♯ minor to C minor', 'Everything slides down one key. A jolt, with no preparation.'],
          ['C minor to E♭ major', 'Relative keys. Same notes, new centre.'],
          ['C minor to G major', 'A pivot. V stops being a signpost and becomes the destination.'],
        ],
        figure: {
          kind: 'keys',
          sound: 'choir',
          sharps: false,
          options: [
            {
              label: 'All six landmarks',
              caption: 'The skeleton of the song in six chords.',
              chords: [
                { name: 'C♯m', role: '0:00', notes: [61, 64, 68] },
                { name: 'Cm', role: '0:16', notes: [60, 63, 67] },
                { name: 'A♭', role: '1:02', notes: [60, 63, 68] },
                { name: 'Cm', role: '1:10', notes: [60, 63, 67] },
                { name: 'E♭', role: '1:46', notes: [63, 67, 70] },
                { name: 'G', role: '2:16', notes: [67, 71, 74] },
              ],
            },
          ],
        },
      },
      {
        heading: 'The bigger shape',
        text: [
          'Look at the start and the end. It opens in C♯ minor, dark and high-strung, and closes in G major. In between, the tune’s first two notes were G and C. The song ends by making a home of the first of them.',
          'You don’t have to plan that to feel it. But when you write your own, choosing where to end first makes everything before it easier.',
        ],
      },
      {
        heading: 'Make it yours',
        text: ['Change one thing at a time, so you can hear what it did.'],
        terms: [
          ['New chord', 'Swap the B♭ chord for E♭ or Gm. Both contain the B♭ you’re holding in the tune, and each changes its mood.'],
          ['New register', 'Play the tune an octave lower on the choir.'],
          ['New rhythm', 'Hold the bass for a whole bar instead of bouncing.'],
          ['New ending', 'Finish on Cm, then on G. Decide what the song means.'],
        ],
      },
    ],
    tryIt: 'Pick one change from the list, save it as a new scene, and leave yourself a note about what it did.',
  },
}

/** Lesson pages share the id "listen", so that one is looked up by lesson. */
export const diveFor = (lessonId: string, pageId: string): (Dive & { id: string }) | undefined => {
  const id = pageId === 'listen' ? `${lessonId.split('-')[0]}-listen` : pageId
  return DIVES[id] && { ...DIVES[id], id }
}
