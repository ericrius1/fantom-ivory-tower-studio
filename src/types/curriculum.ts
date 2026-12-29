export type MasteryLevel = 'new' | 'practicing' | 'solid'

export interface DrillStep {
  id: string
  label: string // e.g. "Cm (C Minor)" or "G5 -> C6"
  sublabel?: string // e.g. "Left hand: C2 | Right hand: C4-Eb4-G4"
  midiNotes: number[] // Required MIDI notes (e.g. [60, 63, 67])
  leftHandNotes?: number[]
  rightHandNotes?: number[]
  fingering?: Record<number, string> // midiNote -> finger label e.g. "1", "3", "5"
  beats: number // Duration in beats
  fantomDisplayCode: string // <= 6 ASCII chars for FANTOM Beat/Bar display (e.g. "C MIN", "G->C")
  chordHint?: string
}

export interface PracticeDrill {
  id: string
  title: string
  subtitle: string
  bpm: number
  synthPreset: 'strings' | 'bass' | 'brass' | 'choir' | 'bell' | 'piano'
  mode: 'chords' | 'melody' | 'bass'
  steps: DrillStep[]
  tip: string
}

export interface TrRecRow {
  instrument: string
  color: string
  midiDrumNote: number // GM drum note for Web Audio preview
  steps: number[] // 1-indexed 1..16
  accentSteps?: number[]
}

export interface TrRecPattern {
  title: string
  bpm: number
  description: string
  rows: TrRecRow[]
}

export interface FantomStep {
  id: string
  title: string
  buttonPath: string[] // e.g. ["SCENE", "ZONE VIEW", "Zone 1", "TYPE -> ACB"]
  detail: string
  whyItMatters?: string
}

export interface ZoneRecipe {
  zone: number
  name: string
  engine: 'ACB' | 'ZEN-Core' | 'V-Piano' | 'SuperNATURAL' | 'n/zyme' | 'Rhythm'
  patchIdea: string
  keyRange: string
  knobTip: string
  color: string
  fantomColorIndex: number // Ableton/FANTOM DAW CTRL color index
}

export interface ModuleSection {
  id: string
  number: number
  shortCode: string // <= 8 chars for FANTOM DAW CTRL Scene row (e.g. "1.SETUP")
  title: string
  subtitle: string
  songAct: 'Orientation' | 'Act 1: Night Hob' | 'Bridge: Swell' | 'Act 2: Ivory Tower' | 'Full Remix'
  timestampLabel: string // e.g. "1:10 – 1:46"
  youtubeStartSeconds: number
  keySignature: string
  bpm: number
  accentColor: 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet' | 'sky'
  fantomTrackHighlight: number // 0..5 column to highlight on FANTOM DAW CTRL screen
  fantomPadColor: number // FANTOM RGB pad color code
  goal: string
  plainEnglishTheory: {
    heading: string
    body: string
    takeaway: string
  }
  fantomSkills: string[]
  fantomWalkthrough: FantomStep[]
  zoneRecipes?: ZoneRecipe[]
  drills: PracticeDrill[]
  trRecPattern?: TrRecPattern
  splitPointMidi?: number // e.g., 60 (C4) if this lesson uses a LH/RH split
  checkpointChecklist: {
    id: string
    text: string
  }[]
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
  notes: string
  aiQuestions: string
  practiceMinutes: number
  lastPracticedAt?: string
}

export interface JourneyState {
  version: number
  songTitle: string
  synthModel: string
  currentModuleId: string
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
