import type { Drill, DrillStep, Lesson, Page, PageSpec, SetupStep, ZonePlan } from '../types/curriculum'

export const SONG = {
  title: 'The Ivory Tower (Tribute Remix)',
  artist: 'Luke P Cunningham',
  youtubeId: 'yKL6_rhdI_I',
  seconds: 150,
  synth: 'Roland FANTOM 6 EX',
}

/** Section starts, drawn as rules on the song map. */
export const SECTIONS = [
  { at: 0, name: 'Night Hob' },
  { at: 62, name: 'Swell' },
  { at: 70, name: 'Ivory Tower' },
  { at: 106, name: 'Lift' },
]

/** Column headers on the FANTOM's own DAW CTRL screen. */
export const FANTOM_TRACK_HEADERS = [
  { name: 'DRUMS', colorIndex: 13 },
  { name: 'BASS', colorIndex: 14 },
  { name: 'STRINGS', colorIndex: 3 },
  { name: 'BRASS', colorIndex: 4 },
  { name: 'CHOIR', colorIndex: 6 },
  { name: 'BELLS', colorIndex: 63 },
]

export const ZONES: ZonePlan[] = [
  { zone: 1, name: 'Bass', sound: 'SH-101 or JUPITER-8 (ACB)', hand: 'left' },
  { zone: 2, name: 'Strings', sound: 'Z-Core Small Strings', hand: 'right' },
  { zone: 3, name: 'Pad', sound: 'Warm analog pad', hand: 'right' },
  { zone: 4, name: 'Brass', sound: '80s synth brass', hand: 'right' },
  { zone: 5, name: 'Choir', sound: 'Soft “aah” choir', hand: 'right' },
  { zone: 6, name: 'Bells', sound: 'Crystal bell', hand: 'right' },
  { zone: 10, name: 'Drums', sound: '80s electronic kit', hand: 'none' },
]

type Extra = Pick<DrillStep, 'left' | 'hint'>

/** A step from a name, notes, the fingers low to high, and a length in beats. */
const s = (id: string, name: string, notes: number[], fingers: number[], beats: number, extra: Extra = {}): DrillStep => ({
  id,
  name,
  notes,
  fingers: Object.fromEntries(notes.map((n, i) => [n, fingers[i]])),
  beats,
  ...extra,
})

const setup = (step: SetupStep): PageSpec => ({ kind: 'setup', step })
const play = (drill: Drill): PageSpec => ({ kind: 'play', drill })

function toPage(spec: PageSpec): Page {
  switch (spec.kind) {
    case 'listen':
      return { ...spec, id: 'listen', title: 'Listen' }
    case 'zones':
      return { ...spec, id: 'zones', title: 'Where each sound goes' }
    case 'wrap':
      return { ...spec, id: 'wrap', title: 'How it went' }
    case 'setup':
      return { ...spec, id: spec.step.id, title: spec.step.title, check: spec.step.check, records: spec.step.records }
    case 'beat':
      return { ...spec, id: spec.beat.id, title: spec.beat.title, check: spec.beat.check }
    case 'play':
      return { ...spec, id: spec.drill.id, title: spec.drill.title, check: spec.drill.check }
  }
}

// Each destination belongs to the current scene. Letters are chosen on the
// instrument, never inferred from completing the lesson.
export const takes: Record<number, { name: string; track: number; slot: string; tip: string }> = {
  2: { name: 'Strings', track: 2, slot: 'A', tip: 'Play a short phrase of your own. Keep the notes separate. If you already have drums, listen for the beat as you play.' },
  4: { name: 'Bass', track: 1, slot: 'A', tip: 'Play your own bass part with the kick. If your hands are off the keys and you only hear drums afterward, check the new box on Track 1.' },
  5: { name: 'Chords', track: 3, slot: 'A', tip: 'Play the pad part with your right hand. To keep a separate choir part, repeat these steps on Track 5 in an empty slot.' },
  6: { name: 'Melody', track: 4, slot: 'A', tip: 'Record just your lead. Let your saved tracks handle the backing. For a separate bell part, repeat on Track 6 in an empty slot.' },
  7: { name: 'Finale', track: 3, slot: 'B', tip: 'Play a new ending. Keep the earlier chord pattern intact. Give the last chord time to ring before the loop ends.' },
}

/** Something a lesson leaves on the FANTOM. Keys are stored with progress, so never rename them. */
export interface Part {
  key: string
  name: string
  track?: number
  optional?: boolean
}

const PARTS: Record<number, Part[]> = {
  2: [{ key: 'Strings', name: 'Strings', track: 2 }],
  3: [
    { key: 'Beat', name: 'Beat', track: 10 },
    { key: 'Fill', name: 'Fill', track: 10 },
  ],
  4: [{ key: 'Bass', name: 'Bass', track: 1 }],
  5: [
    { key: 'Chords', name: 'Chords', track: 3 },
    { key: 'Choir', name: 'Choir', track: 5, optional: true },
  ],
  6: [
    { key: 'Melody', name: 'Melody', track: 4 },
    { key: 'Bells', name: 'Bells', track: 6, optional: true },
  ],
  7: [{ key: 'Finale', name: 'Finale', track: 3 }],
  8: [{ key: 'song', name: 'Whole song' }],
}

export const partsOf = (lesson: Pick<Lesson, 'number'>): Part[] => PARTS[lesson.number] ?? []

/** Where recording a lesson's part begins. */
export const recordStart = (lesson: Lesson) => lesson.pages.find((p) => p.id === 'record' || p.id === 'm8-f1' || p.records)

const required = (n: number) => PARTS[n].filter((p) => !p.optional).map((p) => p.key)

function recordingPages(n: number): PageSpec[] {
  const take = takes[n]
  if (!take) return []
  const { name, track, slot, tip } = take
  const backing = n === 2
    ? 'If you have drums, hold the colored 10-A box until it highlights. Otherwise use the click.'
    : 'Hold your drum box (usually 10-A) until it highlights.'
  return [
    setup({
      id: 'record',
      title: 'Record your ' + name.toLowerCase(),
      actions: [
        'Select Zone ' + track + '. Play a key. Check that only your intended sound plays.',
        'Press [PATTERN]. ' + backing,
        'Press [REC] once. Touch <TRACK/PATTERN>.',
        'Use the [ARROWS] to frame an empty box on Track ' + track + '. Try ' + track + '-' + slot + ' only if blank.',
      ],
      note: 'Check for NEW. MIX adds to a recording. Leave filled boxes alone. If the grid stays open, press REC to return to REC STANDBY. Stay in your IVORY TOWER scene.',
    }),
    setup({
      id: 'take',
      title: 'Play a four-bar take',
      actions: [
        'In REC STANDBY, set Length to 4 and Count In to 1 MEAS.',
        'Turn LOOP REC SW off. Turn CLICK on. Check Track ' + track + ' and NEW.',
        'Press [PLAY]. Count four clicks in 4/4, then play for four bars.',
        'Recording switches to playback. Lift your hands and listen. Press [STOP].',
      ],
      note: tip + ' Use the scene tempo for all parts. The app speed only affects practice.',
    }),
    setup({
      id: 'hear',
      title: 'Listen back',
      actions: [
        'Press [PATTERN]. Frame the new box on Track ' + track + '. Hold [SHIFT] and press [PLAY] to hear it alone.',
        'Press [STOP]. Hold each part to highlight it. Press [PLAY] to hear them together, then [STOP].',
      ],
      note: 'Not happy with it? Go back a page and record into a blank box, so this take stays safe.',
    }),
    setup({
      id: 'keep',
      title: 'Save it',
      records: required(n),
      actions: ['Save tone edits in a free user slot.', '[WRITE] then <SCENE>. Check IVORY TOWER, then confirm twice.'],
      note: 'The scene holds your patterns. Switching scenes without saving loses them.',
    }),
  ]
}

const lesson = (l: Omit<Lesson, 'pages'>, pages: PageSpec[]): Lesson => ({
  ...l,
  pages: [{ kind: 'listen' } as PageSpec, ...pages, ...recordingPages(l.number), { kind: 'wrap' } as PageSpec].map(toPage),
})

const SAVE_ACTIONS = ['Press [WRITE]', 'Touch <SCENE>', 'Touch <OK>, then <OK> again']

export const LESSONS: Lesson[] = [
  lesson(
    {
      id: 'm1-studio-launch',
      number: 1,
      name: 'Set up',
      code: '1 SETUP',
      from: 0,
      to: 150,
      inSong: false,
      ink: 'both',
      bpm: 123,
      intro: 'Hear the whole remix once, then make a home for it on the FANTOM.',
      listenFor: 'Racing strings at the start. A choir at 1:02. Then the big tune arrives at 1:10.',
      checkpoints: [
        { id: 'm1-c1', text: 'Saved a scene named IVORY TOWER' },
        { id: 'm1-c2', text: 'Connected the FANTOM over USB' },
        { id: 'm1-c3', text: 'Played the five anchor notes' },
      ],
    },
    [
      setup({
        id: 'm1-f4',
        title: 'Link the piano to this page',
        actions: ['Connect the FANTOM to this PC by USB', 'Choose Connect piano at the top of this page', 'Press [DAW CTRL]'],
        note: 'The eight lessons appear on the FANTOM’s screen, and its pads become a remote for this page.',
        check: 'm1-c2',
      }),
      setup({
        id: 'm1-f1',
        title: 'Choose a scene for the song',
        actions: ['Press [SCENE SELECT]', 'Touch a scene you don’t mind replacing'],
        note: 'A scene holds a whole song: every sound, beat and level.',
      }),
      setup({
        id: 'm1-f2',
        title: 'Save it as Ivory Tower',
        actions: [
          'Press [WRITE], then touch <SCENE>',
          'Touch <Rename>, type IVORY TOWER, touch <OK>',
          'Turn the [VALUE] dial to pick a slot',
          'Touch <OK>, then <OK> again',
        ],
        note: 'Saving replaces what was in that slot. Save after every session, or your changes are lost.',
        check: 'm1-c1',
      }),
      setup({
        id: 'm1-f3',
        title: 'Set the tempo to 123',
        note: 'If you see EXTERNAL, press EXIT. Go to MENU → SYSTEM → SYNC/TEMPO. Set Sync Mode to INTERNAL, then try again.',
        actions: ['Press [TEMPO]', 'Turn the [VALUE] dial to 123', 'Press [EXIT]'],
      }),
      { kind: 'zones' },
      setup({
        id: 'm1-zone-one',
        title: 'Choose a piano for Zone 1',
        actions: [
          'Press [ZONE VIEW], then [ZONE SELECT 1].',
          'Press [A.PIANO], the first tone button.',
          'Use the [ARROWS] to highlight the piano name and number.',
          'Turn the large [VALUE] dial above the arrows. Leave the small filter knob alone. Play a key.',
        ],
        note: 'Seeing Zone 9? Switch to bank 1-8 and select 1 again. If VALUE does nothing, highlight the tone name and press ENTER. In TONE LIST, touch a piano and press E6 (OK) below the screen.',
      }),
      play({
        id: 'd1-anchors',
        title: 'Five anchor notes',
        bpm: 90,
        sound: 'piano',
        check: 'm1-c3',
        steps: [
          s('d1-s1', 'C', [60], [1], 2, { hint: 'Middle C. Just left of two black keys.' }),
          s('d1-s2', 'E♭', [63], [2], 2, { hint: 'The right one of the two black keys.' }),
          s('d1-s3', 'G', [67], [3], 2, { hint: 'The big melody starts on this note.' }),
          s('d1-s4', 'B♭', [70], [4], 2, { hint: 'The top one of the three black keys.' }),
          s('d1-s5', 'C', [72], [5], 4, { hint: 'The next C up, with your little finger.' }),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm2-night-hob-ostinato',
      number: 2,
      name: 'Strings',
      code: '2 STRING',
      from: 0,
      to: 32,
      inSong: true,
      ink: 'right',
      bpm: 120,
      intro: 'The racing pulse that opens the song. Short, even notes.',
      listenFor: 'At 0:16 everything drops by one key, from C♯ minor to C minor.',
      checkpoints: [
        { id: 'm2-c1', text: 'Put Z-Core strings on zone 2' },
        { id: 'm2-c2', text: 'Tightened the attack and release' },
        { id: 'm2-c3', text: 'Played the C♯m to Cm drop' },
      ],
    },
    [
      setup({
        id: 'm2-f1',
        title: 'Put strings on zone 2',
        actions: [
          'Press [ZONE VIEW], then [ZONE SELECT 2].',
          'Press [STRINGS]. Highlight the tone name and press [ENTER].',
          'Touch the search icon and enter Small Strings.',
          'Choose PR-A 0216 Small Strings and confirm with E6 (OK).',
        ],
        note: 'Check for Z-Core beside the tone. SN-A 0008 Strings Stacc already sounds short, but uses different controls. Here we want to shape the sound ourselves.',
        check: 'm2-c1',
      }),
      setup({
        id: 'm2-f2',
        title: 'Make the notes short',
        actions: [
          'Press [ZONE SELECT 2] and press [AMP ENV]. Look for blue rings.',
          'Turn [A] right. Play a fresh note. Turn it left and play again for a faster start.',
          'Tap and release a key. Turn [R] left and tap again. Listen for a shorter tail.',
        ],
        note: 'No blue rings? Go back and choose Z-Core Small Strings (PR-A 0216). For short, separate notes, release each key before playing the next.',
        check: 'm2-c2',
      }),
      setup({
        id: 'm2-f3',
        title: 'Brighten the sound',
        actions: ['Turn [CUTOFF] a little right of centre', 'Add a touch of [RESONANCE]'],
        note: 'Play a few keys while you turn, and stop where you like it.',
      }),
      play({
        id: 'd2-triads',
        title: 'The one-key drop',
        bpm: 100,
        sound: 'strings',
        sharps: true,
        check: 'm2-c3',
        steps: [
          s('d2a-1', 'C♯m', [61, 64, 68], [1, 3, 5], 4, { hint: 'Black, white, black.' }),
          s('d2a-2', 'G♯m', [68, 71, 75], [1, 3, 5], 4, { hint: 'Same shape, higher up.' }),
          s('d2a-3', 'C♯m', [61, 64, 68], [1, 3, 5], 4, { hint: 'Back to where you started.' }),
          s('d2a-4', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'Slide the whole hand one key left.' }),
        ],
      }),
      play({
        id: 'd2-ostinato',
        title: 'The racing line',
        bpm: 112,
        sound: 'strings',
        sharps: true,
        steps: [
          s('d2b-1', 'C♯', [61], [1], 1, { hint: 'Tap each key and let go quickly.' }),
          s('d2b-2', 'G♯', [68], [2], 1),
          s('d2b-3', 'C♯', [73], [3], 1),
          s('d2b-4', 'D♯', [75], [4], 1),
          s('d2b-5', 'E', [76], [5], 2, { hint: 'The top. Now back down.' }),
          s('d2b-6', 'D♯', [75], [4], 1),
          s('d2b-7', 'C♯', [73], [3], 1),
          s('d2b-8', 'G♯', [68], [2], 2),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm3-tr-rec-drums',
      number: 3,
      name: 'Drums',
      code: '3 DRUMS',
      from: 32,
      to: 70,
      inSong: true,
      ink: 'both',
      bpm: 123,
      intro: 'Build the beat by lighting up steps. No drumming needed.',
      listenFor: 'A kick on every beat, and a big drum hit that lands at 1:10.',
      checkpoints: [
        { id: 'm3-c1', text: 'Put a drum kit on zone 10' },
        { id: 'm3-c2', text: 'Programmed the beat in TR-REC' },
        { id: 'm3-c3', text: 'Saved the scene with the beat in it' },
      ],
    },
    [
      setup({
        id: 'm3-f1',
        title: 'Put a drum kit on zone 10',
        actions: [
          'Press [ZONE VIEW]',
          'Press [ZONE 9-16], then [ZONE SELECT 2]',
          'Press [DRUMS]',
          'Highlight the tone name. Turn the large [VALUE] dial to find an 80s or electronic kit',
        ],
        note: 'The second button now means zone 10. Try the lowest keys to hear each drum.',
        check: 'm3-c1',
      }),
      setup({
        id: 'm3-f2',
        title: 'Open the step recorder',
        actions: [
          'Press [PATTERN], then [REC] once.',
          'In REC STANDBY, touch <TRACK/PATTERN>.',
          'Move the red frame to Track 10, slot A with the cursor [ARROWS].',
          'Check for 10-A. Choose TR-REC with [E2] below the screen.',
        ],
        note: 'Use an empty slot for a new beat. A blue box already holds music. If you already made beat A, leave it there and skip ahead to the second beat.',
      }),
      {
        kind: 'beat',
        beat: {
          id: 'm3-f3',
          title: 'Copy this beat',
          bpm: 123,
          check: 'm3-c2',
          rows: [
            { name: 'Kick', key: 'C2', note: 36, steps: [1, 5, 9, 13], accents: [1, 9] },
            { name: 'Snare', key: 'D2', note: 38, steps: [5, 13], accents: [5, 13] },
            { name: 'Hi-hat', key: 'F♯2', note: 42, steps: [1, 3, 5, 7, 9, 11, 13, 15], accents: [1, 5, 9, 13] },
            { name: 'Low tom', key: 'G2', note: 43, steps: [1, 14, 15, 16], accents: [1, 16] },
          ],
        },
      },
      setup({
        id: 'm3-f4',
        title: 'Find the empty B slot',
        actions: [
          'Press [STOP], then [PATTERN].',
          'Press [REC] once. In REC STANDBY, touch <TRACK/PATTERN>.',
          'Use the cursor [ARROWS] to move the red frame from 10-A to 10-B.',
          'Check for NEW and 10-B. Press [E2] under the screen for TR-REC.',
        ],
        note: 'Only A looks filled? That is your first beat. B is the next blank slot on the same track. If B is filled too, use another empty letter in place of B. MIX adds notes to an existing beat.',
      }),
      setup({
        id: 'm3-fill',
        title: 'Make the fill for 1:10',
        actions: [
          'Play the kick key. Light steps 1, 5, 9 and 13.',
          'Find a crash cymbal on the keys. Light step 1.',
          'Play the low tom. Light steps 13 to 16.',
          'Press [TR-REC] to finish.',
        ],
        note: 'Check the destination before you start. Use your new slot, usually 10-B. Keep 10-A for the steady beat.',
      }),
      setup({
        id: 'm3-f5',
        title: 'Save the scene',
        actions: SAVE_ACTIONS,
        note: 'Patterns live inside the scene. They’re lost if you switch scenes without saving.',
        check: 'm3-c3',
      }),
      setup({
        id: 'm3-playback',
        title: 'Hear your drum patterns',
        records: required(3),
        actions: [
          'Press [PATTERN]. Use the [ARROWS] to frame 10-A. Hold [SHIFT] and press [PLAY].',
          'Listen for the steady kick and snare. Press [STOP].',
          'Frame 10-B and play it the same way. Listen for the crash and toms, then [STOP].',
        ],
        note: 'Use the buttons on the FANTOM. The frame turns blue while you hold SHIFT.',
      }),
      play({
        id: 'd3-kick-snare',
        title: 'Feel the beat on the keys',
        bpm: 100,
        sound: 'bass',
        steps: [
          s('d3-1', 'C', [36], [5], 1, { left: [36], hint: 'Kick. The lowest key on the piano.' }),
          s('d3-2', 'D', [38], [4], 1, { left: [38], hint: 'Snare. The next white key.' }),
          s('d3-3', 'C', [36], [5], 1, { left: [36], hint: 'Kick.' }),
          s('d3-4', 'D', [38], [4], 1, { left: [38], hint: 'Snare.' }),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm4-acb-bass-filter',
      number: 4,
      name: 'Bass',
      code: '4 BASS',
      from: 16,
      to: 106,
      inSong: true,
      ink: 'left',
      bpm: 123,
      intro: 'Three low notes in the left hand carry the main tune.',
      listenFor: 'The bass jumping up an octave and back, like a heartbeat.',
      checkpoints: [
        { id: 'm4-c1', text: 'Put an analog bass on zone 1' },
        { id: 'm4-c2', text: 'Swept the filter by hand' },
        { id: 'm4-c3', text: 'Played the C, B♭, G bass line' },
      ],
    },
    [
      setup({
        id: 'm4-f1',
        title: 'Set Zone 1 to ACB',
        actions: [
          'Press [ZONE VIEW] until DISP at the top right reads 1.',
          'Press [ZONE SELECT 1]. Check for ZONE 1 on screen.',
          'Use the [ARROWS] below the big dial to highlight the value under TYPE.',
          'Turn the large [VALUE] dial to ACB. If a list opens, choose ACB and touch OK.',
        ],
        note: 'Seeing ZONE 9? Press ZONE 1-8/9-16 to the left of the sliders, then select 1 again. TYPE is just above the on-screen keys at the far left.',
      }),
      setup({
        id: 'm4-bank',
        title: 'Choose an SH-101 bass',
        actions: [
          'Use the [ARROWS] to highlight BANK, just right of TYPE.',
          'Turn [VALUE] to SH101. If a list opens, confirm with OK.',
          'Move up to the tone name. Turn VALUE to 0006 Big Bass.',
          'Play a low C to hear it.',
        ],
        note: 'If ACB or SH101 is missing, check Zone 1 first. The SH-101 needs the ACB002 expansion. You can also use the JP8 bank and choose a bass by ear.',
        check: 'm4-c1',
      }),
      setup({
        id: 'm4-f2',
        title: 'Look inside the synth',
        actions: ['Press [MENU]', 'Touch <TONE EDIT>', 'Press [EXIT] when you’ve had a look'],
        note: 'You’ll see the vintage synth’s own front panel on the screen.',
      }),
      setup({
        id: 'm4-f3',
        title: 'Sweep the filter',
        actions: ['Hold low C with your left hand', 'Turn [CUTOFF] slowly from 9 to 2 o’clock', 'Add a little [RESONANCE] and sweep again'],
        note: 'This is the move that builds up to the big tune.',
        check: 'm4-c2',
      }),
      play({
        id: 'd4-roots',
        title: 'Three bass notes',
        bpm: 108,
        sound: 'bass',
        check: 'm4-c3',
        steps: [
          s('d4a-1', 'C', [36], [5], 4, { left: [36], hint: 'The lowest key, held for four beats.' }),
          s('d4a-2', 'B♭', [46], [2], 4, { left: [46], hint: 'The top of the three black keys.' }),
          s('d4a-3', 'C', [36], [5], 4, { left: [36] }),
          s('d4a-4', 'B♭', [46], [2], 4, { left: [46] }),
          s('d4a-5', 'G', [43], [3], 4, { left: [43], hint: 'This one wants to pull you back to C.' }),
        ],
      }),
      play({
        id: 'd4-octave',
        title: 'The octave bounce',
        bpm: 112,
        sound: 'bass',
        steps: [
          s('d4b-1', 'C', [36], [5], 1, { left: [36], hint: 'Little finger low, thumb high.' }),
          s('d4b-2', 'C', [48], [1], 1, { left: [48] }),
          s('d4b-3', 'C', [36], [5], 1, { left: [36] }),
          s('d4b-4', 'C', [48], [1], 1, { left: [48] }),
          s('d4b-5', 'G', [43], [5], 1, { left: [43], hint: 'Move the whole hand up to G.' }),
          s('d4b-6', 'G', [55], [1], 1, { left: [55] }),
          s('d4b-7', 'B♭', [46], [5], 1, { left: [46], hint: 'And up to B♭.' }),
          s('d4b-8', 'B♭', [58], [1], 1, { left: [58] }),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm5-ivory-chords-layers',
      number: 5,
      name: 'Chords',
      code: '5 CHORDS',
      from: 62,
      to: 106,
      inSong: true,
      ink: 'right',
      bpm: 123,
      intro: 'Pad and choir together. Three hand shapes cover the main tune.',
      listenFor: 'The choir rising out of nothing at 1:02, then the full chords at 1:10.',
      checkpoints: [
        { id: 'm5-c1', text: 'Layered the pad and the choir' },
        { id: 'm5-c2', text: 'Split the keyboard at middle C' },
        { id: 'm5-c3', text: 'Played the main chords' },
      ],
    },
    [
      setup({
        id: 'm5-f1',
        title: 'Layer a pad and a choir',
        actions: [
          'Press [ZONE SELECT 3], then [PAD]. Find a warm one.',
          'Press [ZONE SELECT 5], then [CHOIR]. Find an “aah”.',
          'Light [ZONE ON 3] and [ZONE ON 5] red',
        ],
        note: 'Every zone lit red sounds together when you play.',
        check: 'm5-c1',
      }),
      setup({
        id: 'm5-f2',
        title: 'Split the keyboard at middle C',
        actions: [
          'Hold [SHIFT] and press [SPLIT]',
          'Set zone 1’s highest key to B3',
          'Set zones 3 and 5’s lowest key to C4',
          'Light [ZONE ON 1] red as well',
        ],
        note: 'Hold SHIFT. On its own, SPLIT pairs zones 1 and 4, which isn’t what you want here.',
        check: 'm5-c2',
      }),
      setup({
        id: 'm5-f3',
        title: 'Balance the sounds',
        actions: [
          'Light [PAN/LEVEL] so the sliders set volume',
          'Set [SLIDER 1], the bass, to about 80%',
          'Set [SLIDER 3], the pad, a little lower',
          'Set [SLIDER 5], the choir, lower still',
        ],
        note: 'At 1:02, push slider 5 up slowly to make the choir swell.',
      }),
      play({
        id: 'd5-swell',
        title: 'The choir swell',
        bpm: 95,
        sound: 'choir',
        steps: [
          s('d5a-1', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'Press gently and let it bloom.' }),
          s('d5a-2', 'A♭', [60, 63, 68], [1, 3, 5], 4, { hint: 'Only the little finger moves, up one key.' }),
          s('d5a-3', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'Back down. This is the big hit at 1:10.' }),
        ],
      }),
      play({
        id: 'd5-main-chords',
        title: 'The main chords',
        bpm: 110,
        sound: 'choir',
        check: 'm5-c3',
        steps: [
          s('d5b-1', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'Thumb on middle C.' }),
          s('d5b-2', 'B♭', [58, 62, 65], [1, 3, 5], 4, { hint: 'The whole hand moves a little left.' }),
          s('d5b-3', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'And back.' }),
          s('d5b-4', 'B♭', [58, 62, 65], [1, 3, 5], 4),
          s('d5b-5', 'G', [59, 62, 67], [1, 2, 5], 4, { hint: 'Thumb up one key. Little finger up to G.' }),
          s('d5b-6', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'Home.' }),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm6-soaring-melody',
      number: 6,
      name: 'Melody',
      code: '6 MELODY',
      from: 70,
      to: 106,
      inSong: true,
      ink: 'right',
      bpm: 123,
      intro: 'The tune everyone remembers, on brass with bells on top.',
      listenFor: 'The leap from G up to C at 1:10. Sing it before you play it.',
      checkpoints: [
        { id: 'm6-c1', text: 'Layered the brass and the bells' },
        { id: 'm6-c2', text: 'Added vibrato to a held note' },
        { id: 'm6-c3', text: 'Played both phrases' },
      ],
    },
    [
      setup({
        id: 'm6-f1',
        title: 'Layer brass and bells',
        actions: [
          'Press [ZONE SELECT 4], then [BRASS]. Find a synth brass.',
          'Press [ZONE SELECT 6], then [KEYS]. Find a bell.',
          'Light [ZONE ON 4] and [ZONE ON 6] red',
          'Pull [SLIDER 6] down to about half of [SLIDER 4]',
        ],
        note: 'No bell under KEYS? Try the SYNTH button too.',
        check: 'm6-c1',
      }),
      setup({
        id: 'm6-f2',
        title: 'Lean into a note',
        actions: ['Hold the C above middle C', 'Keep holding, and press a little deeper'],
        note: 'That extra pressure is aftertouch. On many brass sounds it makes the note swell or shimmer.',
      }),
      setup({
        id: 'm6-f3',
        title: 'Add vibrato with the lever',
        actions: ['Hold a long note with your right hand', 'Push the [PITCH/MOD] lever away from you'],
        note: 'Use it on the long notes only.',
        check: 'm6-c2',
      }),
      play({
        id: 'd6-phrase1',
        title: 'First phrase',
        bpm: 112,
        sound: 'brass',
        steps: [
          s('d6a-1', 'G', [67], [1], 1, { hint: 'A short lead-in.' }),
          s('d6a-2', 'C', [72], [4], 3, { hint: 'The leap. Hold it for three beats.' }),
          s('d6a-3', 'G', [67], [1], 1),
          s('d6a-4', 'F', [65], [1], 1, { hint: 'Thumb again, one key down.' }),
          s('d6a-5', 'B♭', [70], [4], 4, { hint: 'Hold for four.' }),
        ],
      }),
      play({
        id: 'd6-phrase2',
        title: 'Second phrase',
        bpm: 112,
        sound: 'brass',
        check: 'm6-c3',
        steps: [
          s('d6b-1', 'G', [67], [1], 1, { hint: 'Starts the same way.' }),
          s('d6b-2', 'C', [72], [4], 3, { hint: 'Hold for three.' }),
          s('d6b-3', 'G', [67], [1], 1),
          s('d6b-4', 'A', [69], [2], 1),
          s('d6b-5', 'B♭', [70], [3], 2),
          s('d6b-6', 'F', [65], [1], 1),
          s('d6b-7', 'E♭', [63], [2], 1, { hint: 'Second finger crosses over the thumb.' }),
          s('d6b-8', 'F', [65], [3], 1),
          s('d6b-9', 'G', [67], [4], 2),
          s('d6b-10', 'B', [71], [5], 3, { hint: 'A white key this time. It leads back to C.' }),
        ],
      }),
      play({
        id: 'd6-twohands',
        title: 'Both hands',
        bpm: 95,
        sound: 'brass',
        steps: [
          s('d6c-1', 'C + G', [48, 67], [5, 1], 1, { left: [48], hint: 'Bass in the left, tune in the right.' }),
          s('d6c-2', 'C + C', [48, 72], [5, 4], 3, { left: [48], hint: 'Left stays. Right leaps up.' }),
          s('d6c-3', 'B♭ + B♭', [46, 70], [4, 4], 4, { left: [46], hint: 'Both hands move down to B♭.' }),
          s('d6c-4', 'G + B', [43, 71], [5, 5], 4, { left: [43], hint: 'Left down to G. Right up one key.' }),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm7-climax-modulation',
      number: 7,
      name: 'Finale',
      code: '7 FINALE',
      from: 106,
      to: 150,
      inSong: true,
      ink: 'right',
      bpm: 123,
      intro: 'The song turns bright, climbs, and lands on a long G major.',
      listenFor: 'The mood lifting at 1:46, and the last chord ringing out from 2:16.',
      checkpoints: [
        { id: 'm7-c1', text: 'Added a long hall reverb' },
        { id: 'm7-c2', text: 'Played the lift chords' },
        { id: 'm7-c3', text: 'Landed the final G major' },
      ],
    },
    [
      setup({
        id: 'm7-f1',
        title: 'Add a big hall',
        actions: [
          'Press [MENU], then touch <EFFECTS EDIT>',
          'Open the reverb and choose a large hall',
          'Set the time to around 4.5 seconds',
          'Raise the reverb send on zones 5 and 6',
        ],
        note: 'Leave the bass dry so the low end stays clear.',
        check: 'm7-c1',
      }),
      setup({
        id: 'm7-f2',
        title: 'Rehearse the fade',
        actions: [
          'Hold G, B and D with your right thumb, middle and little fingers.',
          'Keep the keys down. With your left hand, slowly lower [SLIDER 5] and [SLIDER 6] together.',
          'Count eight seconds, then lift your fingers.',
        ],
        note: 'Use the 1-8 bank and PAN/LEVEL. Remember where the sliders started so you can bring the sound back after the fade.',
      }),
      play({
        id: 'd7-bsection',
        title: 'The lift',
        bpm: 105,
        sound: 'choir',
        check: 'm7-c2',
        steps: [
          s('d7a-1', 'E♭', [63, 67, 70], [1, 3, 5], 4, { hint: 'Thumb on E♭.' }),
          s('d7a-2', 'D♭', [61, 65, 68], [1, 3, 5], 4, { hint: 'Every finger moves down two keys.' }),
          s('d7a-3', 'E♭', [63, 67, 70], [1, 3, 5], 2, { hint: 'And back up.' }),
          s('d7a-4', 'B♭', [62, 65, 70], [1, 2, 5], 2, { hint: 'Little finger stays put.' }),
          s('d7a-5', 'A♭', [60, 63, 68], [1, 2, 5], 4, { hint: 'Every finger moves down two keys.' }),
          s('d7a-6', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: 'Only the little finger moves, down one.' }),
        ],
      }),
      play({
        id: 'd7-finale',
        title: 'The last climb',
        bpm: 100,
        sound: 'bell',
        check: 'm7-c3',
        steps: [
          s('d7b-1', 'E♭', [63, 67, 70], [1, 3, 5], 2, { hint: 'Same start as the lift.' }),
          s('d7b-2', 'B♭', [62, 65, 70], [1, 2, 5], 2, { hint: 'Little finger stays put.' }),
          s('d7b-3', 'Cm', [60, 63, 67], [1, 3, 5], 2),
          s('d7b-4', 'G', [59, 62, 67], [1, 2, 5], 4, { hint: 'Little finger stays. The sun comes out.' }),
          s('d7b-5', 'Bm', [59, 62, 66], [1, 2, 4], 2, { hint: 'Only G moves, down to F♯.' }),
          s('d7b-6', 'D', [57, 62, 66], [1, 3, 5], 2, { hint: 'Only the thumb moves, down to A.' }),
          s('d7b-7', 'G', [67, 71, 74], [1, 3, 5], 8, { hint: 'Up high. Hold it until it fades.' }),
        ],
      }),
    ],
  ),

  lesson(
    {
      id: 'm8-full-performance',
      number: 8,
      name: 'Whole song',
      code: '8 SONG',
      from: 0,
      to: 150,
      inSong: true,
      ink: 'both',
      bpm: 123,
      intro: 'Check your recorded parts, group them into sections and save a playable song in your scene.',
      listenFor: 'Every part you’ve learned, and where each one comes in.',
      checkpoints: [
        { id: 'm8-c1', text: 'Reviewed the backing patterns' },
        { id: 'm8-c2', text: 'Reviewed the song order' },
        { id: 'm8-c3', text: 'Practised the cue exercise' },
      ],
    },
    [
      setup({
        id: 'm8-f1',
        title: 'Check your recordings',
        check: 'm8-c1',
        actions: [
          'Press [PATTERN]. Find each box listed below and check that it has color.',
          'Frame each one. Hold [SHIFT] and press [PLAY]. Listen, then press [STOP].',
        ],
        note: 'A scene saves the notes you played, not an audio file.',
      }),
      setup({
        id: 'm8-f2',
        title: 'Build a group',
        actions: [
          'Press [PATTERN]. Hold one recorded box per wanted track until highlighted.',
          'Press E5 (GROUPING). Turn E1 to an empty group number.',
          'Press E3 (SET), then E5 (OK). Press [PLAY] to check it, then [STOP].',
          'Repeat for each section in your arrangement. Choose a fresh group each time.',
        ],
        note: 'Try drums and bass first. For another group, include more tracks or swap a pattern. E1 to E6 are the six knobs below the screen, from left to right.',
      }),
      setup({
        id: 'm8-f3',
        title: 'Arrange your groups',
        check: 'm8-c2',
        actions: [
          'Press [GROUP], then E6 (MAKE SONG).',
          'Check where the red frame is. Touch <ADD> for each group in your chosen order.',
          'Press [SONG], then [PLAY]. Listen through every change, then press [STOP].',
        ],
        note: 'Check the song area before adding. If there is already a sequence, listen first. REPLACE changes what is at the cursor.',
      }),
      setup({
        id: 'm8-f4',
        title: 'Save and replay your song',
        records: required(8),
        actions: [
          'Press [WRITE] and choose <SCENE>. Check the destination before confirming twice.',
          'Press [SONG]. Return to the beginning and press [PLAY].',
          'Listen hands off. Check the first group, the transitions and the ending. Press [STOP].',
        ],
        note: 'The next exercise is optional practice. It doesn’t record anything.',
      }),
      play({
        id: 'd8-medley-cue',
        title: 'Walk through the song',
        bpm: 118,
        sound: 'brass',
        check: 'm8-c3',
        steps: [
          s('d8-1', 'C♯m', [61, 64, 68], [1, 3, 5], 4, { hint: '0:00. Racing strings.' }),
          s('d8-2', 'Cm', [60, 63, 67], [1, 3, 5], 4, { hint: '0:16. The one-key drop. Bass comes in.' }),
          s('d8-3', 'A♭', [60, 63, 68], [1, 3, 5], 4, { hint: '1:02. Push the choir slider up.' }),
          s('d8-4', 'G + C', [67, 72], [1, 4], 4, { hint: '1:10. The tune arrives.' }),
          s('d8-5', 'E♭', [63, 67, 70], [1, 3, 5], 4, { hint: '1:46. The lift.' }),
          s('d8-6', 'G', [67, 71, 74], [1, 3, 5], 8, { hint: '2:16. Hold, and fade the sliders.' }),
        ],
      }),
    ],
  ),
]

const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

export const noteName = (midi: number, sharps = false) => (sharps ? SHARPS : FLATS)[midi % 12]
export const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

/** "Cm" to "C minor", for reading aloud. */
export const spoken = (text: string) =>
  text
    .replace(/([A-G][♭♯]?)m\b/g, '$1 minor')
    .replace(/♭/g, ' flat')
    .replace(/♯/g, ' sharp')
    .replace(/\+/g, 'and')

/** The FANTOM's screen takes six plain characters. */
export const forFantom = (text: string) => text.replace(/♭/g, 'b').replace(/♯/g, '#').replace(/ \+ /g, '+').slice(0, 6)
