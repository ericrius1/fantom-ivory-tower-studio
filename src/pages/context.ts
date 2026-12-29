import type { ReactNode, RefObject } from 'react'
import type { useFantomMidi } from '../midi/useFantomMidi'

export interface Settings {
  theme: 'auto' | 'light' | 'dark'
  readAloud: boolean
  /** Send "Hear it" to the FANTOM instead of the computer's speakers. */
  soundOnFantom: boolean
  /** Top key turns the page. */
  pageKeys: boolean
  speed: number
}

/** What the FANTOM's pads and buttons can ask the current page to do. */
export interface Commands {
  hear?: () => void
  along?: () => void
  speed?: (direction: 1 | -1) => void
  /** Stop anything playing by itself. */
  quiet?: () => void
}

export interface PageProps {
  midi: ReturnType<typeof useFantomMidi>
  settings: Settings
  set: (patch: Partial<Settings>) => void
  commands: RefObject<Commands>
  /** Back and Next, rendered in the same place on every page. */
  nav: ReactNode
  onDone: () => void
  /** Something is open over the page, so played notes aren't for it. */
  paused: boolean
  /** Puts up to six characters and a tempo on the FANTOM's screen. */
  readout: (text: string, bpm: number) => void
}

/** Top C and the B below it turn pages, so the drills never use them. */
export const NEXT_KEY = 96
export const BACK_KEY = 95

export const SPEEDS = [50, 60, 70, 80, 90, 100]
export const stepSpeed = (speed: number, dir: 1 | -1) =>
  SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + dir))] ?? 80
