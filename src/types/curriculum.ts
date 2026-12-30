export type MasteryLevel = 'new' | 'practicing' | 'solid'
export type SynthPreset = 'strings' | 'bass' | 'brass' | 'choir' | 'bell' | 'piano'

export interface DrillStep {
  id: string
  /** What is shown huge on screen: "Cm", "B♭", "G". */
  name: string
  notes: number[]
  /** Notes played by the left hand. Everything else is right hand. */
  left?: number[]
  /** MIDI note to finger number. */
  fingers?: Record<number, number>
  beats: number
  /** One short line. Read at a glance, so keep it under about ten words. */
  hint?: string
}

export interface Drill {
  id: string
  title: string
  bpm: number
  sound: SynthPreset
  /** Spell black keys as sharps instead of flats. */
  sharps?: boolean
  steps: DrillStep[]
  /** Checkpoint this drill completes. */
  check?: string
}

/**
 * One job on the FANTOM. In `actions`, [NAME] is a control on the panel and
 * <Name> is something to touch on its screen.
 */
export interface SetupStep {
  id: string
  title: string
  actions: string[]
  note?: string
  check?: string
  /** Parts this page saves. The page only counts as done once you confirm where each one is kept. */
  records?: string[]
}

export interface BeatRow {
  name: string
  key: string
  note: number
  steps: number[]
  accents: number[]
}

export interface Beat {
  id: string
  title: string
  bpm: number
  rows: BeatRow[]
  check?: string
}

export interface ZonePlan {
  zone: number
  name: string
  sound: string
  hand: 'left' | 'right' | 'none'
}

export type PageSpec =
  | { kind: 'listen' }
  | { kind: 'setup'; step: SetupStep }
  | { kind: 'zones' }
  | { kind: 'beat'; beat: Beat }
  | { kind: 'play'; drill: Drill }
  | { kind: 'wrap' }

export type Page = PageSpec & { id: string; title: string; check?: string; records?: string[] }

export interface Lesson {
  id: string
  number: number
  name: string
  /** Up to 8 characters, shown on the FANTOM's own screen. */
  code: string
  /** Where this part is heard in the song, in seconds. */
  from: number
  to: number
  inSong: boolean
  ink: 'left' | 'right' | 'both'
  bpm: number
  intro: string
  listenFor: string
  pages: Page[]
  checkpoints: { id: string; text: string }[]
}

export interface CoachNote {
  id: string
  moduleId: string
  author: string
  createdAt: string
  text: string
}

export interface ModuleProgress {
  mastery: MasteryLevel
  completedCheckpoints: string[]
  completedDrills: string[]
  /** Part key to the box it's kept in on the FANTOM, such as Bass: '1-A'. Empty means not saved. */
  recorded?: Record<string, string>
  donePages?: string[]
  /** "Dive deeper" sections opened, by page id. */
  dives?: string[]
  lastPage?: string
  notes: string
  aiQuestions: string
  practiceMinutes: number
  lastPracticedAt?: string
  editedAt?: string
}

export interface JourneyState {
  version: number
  songTitle: string
  synthModel: string
  currentModuleId: string
  /** The exact page, so the coach can see where you are. */
  currentPage?: { id: string; title: string; number: number; of: number }
  updatedAt: string
  modules: Record<string, ModuleProgress>
  coachNotes: CoachNote[]
  totalPracticeMinutes: number
}

export interface GistSyncConfig {
  gistId: string
  token: string
  filename: string
  autoSync: boolean
  lastSyncedAt?: string
}
