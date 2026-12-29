/**
 * Roland FANTOM 6/7/8 (and EX) Bidirectional MIDI + DAW CTRL SysEx Protocol
 * Verified live against connected FANTOM 6 EX hardware.
 */

export const FANTOM_SYSEX_HEADER = [0xf0, 0x41, 0x10, 0x00, 0x00, 0x00, 0x5b] as const

export const DAW_CTRL_INITIATE = [
  ...FANTOM_SYSEX_HEADER,
  0x12,
  0x0e,
  0x50,
  0x00,
  0x01,
  0xf7,
]

export const DAW_CTRL_TERMINATE = [
  ...FANTOM_SYSEX_HEADER,
  0x12,
  0x0e,
  0x50,
  0x00,
  0x00,
  0xf7,
]

// Sent BY the FANTOM when user presses [DAW CTRL] or connection opens:
// F0 41 10 00 00 00 5B 11 0E ...
export const DAW_CTRL_REFRESH_PREFIX = [0xf0, 0x41, 0x10, 0x00, 0x00, 0x00, 0x5b, 0x11, 0x0e]

// Verified FANTOM RGB Pad & Track color indices (Ableton palette mapping on FANTOM)
export const FANTOM_COLORS = {
  OFF: 0,
  YELLOW: 3,
  GREEN: 4,
  LIGHT_BLUE: 6,
  RED: 13,
  ORANGE: 14,
  DARK_BLUE: 63,
  // Extra rich palette values supported on FANTOM RGB pads / tracks
  PURPLE: 49,
  MAGENTA: 53,
  WHITE: 1,
  CYAN: 37,
} as const

export const FANTOM_PALETTE_SWATCHES: { name: string; code: number; css: string }[] = [
  { name: 'Off', code: 0, css: '#1e2433' },
  { name: 'White', code: 1, css: '#e2e8f0' },
  { name: 'Yellow', code: 3, css: '#facc15' },
  { name: 'Green', code: 4, css: '#22c55e' },
  { name: 'Light Blue', code: 6, css: '#38bdf8' },
  { name: 'Red', code: 13, css: '#ef4444' },
  { name: 'Orange', code: 14, css: '#f97316' },
  { name: 'Cyan', code: 37, css: '#06b6d4' },
  { name: 'Purple', code: 49, css: '#a855f7' },
  { name: 'Magenta', code: 53, css: '#ec4899' },
  { name: 'Dark Blue', code: 63, css: '#3b82f6' },
]

// Clip grid cell states on FANTOM 6x8 touchscreen (Ch 1 Note 8..55)
export const CLIP_STATE = {
  EMPTY: 0,
  SLOT_TRIGGERED_PLAY: 1,
  SLOT_RECORD: 2,
  SLOT_TRIGGERED_REC: 3,
  CLIP_STOPPED: 4,
  CLIP_PLAYING: 6,
  CLIP_TRIGGERED_PLAY: 7,
  CLIP_RECORDING: 8,
  CLIP_TRIGGERED_REC: 9,
} as const

// Transport / Button CCs on DAW CTRL Ch 1 (0xB0)
export const DAW_BUTTON_CC = {
  UP: 1,
  DOWN: 2,
  LEFT: 3,
  RIGHT: 4,
  STOP_ALL: 64,
  PLAY: 80,
  STOP: 81,
  RECORD: 82,
  UNDO: 83,
  METRONOME: 84,
  TAP_TEMPO: 91,
} as const

function toAsciiBytes(text: string, maxLen: number): number[] {
  const clean = text
    .replace(/[^\x20-\x7e]/g, '')
    .trim()
    .slice(0, maxLen)
  const out: number[] = []
  for (let i = 0; i < clean.length; i++) {
    out.push(clean.charCodeAt(i) & 0x7f)
  }
  return out
}

export interface FantomTrackHeader {
  name: string
  colorIndex: number
  hasVolume?: boolean
  hasPan?: boolean
  isReturn?: boolean
}

export function buildTrackInfoSysex(tracks: FantomTrackHeader[]): number[] {
  const slice = tracks.slice(0, 6)
  const payload: number[] = [slice.length]
  for (const t of slice) {
    let status = 64 // DEFAULT_TRACK_STATUS_BYTE
    if (t.isReturn) status |= 32
    if (t.hasPan !== false) status |= 16
    if (t.hasVolume !== false) status |= 8
    payload.push(status)
    payload.push(t.colorIndex & 0x7f)
    payload.push(...toAsciiBytes(t.name, 8))
    payload.push(0)
  }
  return [...FANTOM_SYSEX_HEADER, 0x12, 0x0e, 0x50, 0x01, 0x00, ...payload, 0xf7]
}

export function buildSceneNamesSysex(sceneNames: string[]): number[] {
  const slice = sceneNames.slice(0, 8)
  const payload: number[] = [slice.length]
  for (const name of slice) {
    payload.push(...toAsciiBytes(name, 8))
    payload.push(0)
  }
  return [...FANTOM_SYSEX_HEADER, 0x12, 0x0e, 0x50, 0x02, 0x00, ...payload, 0xf7]
}

export function buildBeatDisplaySysex(text: string): number[] {
  return [
    ...FANTOM_SYSEX_HEADER,
    0x12,
    0x0e,
    0x50,
    0x03,
    0x00,
    ...toAsciiBytes(text, 6),
    0x00,
    0xf7,
  ]
}

export function buildTempoDisplaySysex(text: string): number[] {
  return [
    ...FANTOM_SYSEX_HEADER,
    0x12,
    0x0e,
    0x50,
    0x03,
    0x01,
    ...toAsciiBytes(text, 6),
    0x00,
    0xf7,
  ]
}

export function buildClipCellNote(row0to7: number, col0to5: number, state: number): number[] {
  const note = 8 + row0to7 * 6 + col0to5
  return [0x90, note & 0x7f, state & 0x7f]
}

export function buildSceneButtonNote(row0to7: number, state: number): number[] {
  return [0x90, row0to7 & 0x7f, state & 0x7f]
}

export function buildPadColorNote(padIndex0to15: number, colorCode: number): number[] {
  return [0x99, (60 + padIndex0to15) & 0x7f, colorCode & 0x7f]
}

export function buildButtonLedCC(cc: number, state: 0 | 1 | 2): number[] {
  return [0xb0, cc & 0x7f, state]
}

export function buildTrackVolumeCC(trackIdx0to5: number, value0to127: number): number[] {
  return [0xb1 + trackIdx0to5, 73, value0to127 & 0x7f]
}

export function buildTrackPanCC(trackIdx0to5: number, value0to127: number): number[] {
  return [0xb1 + trackIdx0to5, 72, value0to127 & 0x7f]
}

export function isRefreshRequest(data: Uint8Array): boolean {
  if (data.length < DAW_CTRL_REFRESH_PREFIX.length) return false
  for (let i = 0; i < DAW_CTRL_REFRESH_PREFIX.length; i++) {
    if (data[i] !== DAW_CTRL_REFRESH_PREFIX[i]) return false
  }
  return true
}

// Main FANTOM-6 7 8 port helpers (standard MIDI CC & Scene Change)
export function buildSceneSelectMessages(
  bankLsb0to3: number,
  sceneProgram0to127: number,
  channel0to15 = 15,
): number[][] {
  const ccStatus = 0xb0 | (channel0to15 & 0x0f)
  const pcStatus = 0xc0 | (channel0to15 & 0x0f)
  return [
    [ccStatus, 0, 85], // Bank Select MSB = 85 (FANTOM Scene)
    [ccStatus, 32, bankLsb0to3 & 0x7f],
    [pcStatus, sceneProgram0to127 & 0x7f],
  ]
}

export function buildCutoffCC(zoneChannel0to15: number, val0to127: number): number[] {
  return [0xb0 | (zoneChannel0to15 & 0x0f), 74, val0to127 & 0x7f]
}

export function buildResonanceCC(zoneChannel0to15: number, val0to127: number): number[] {
  return [0xb0 | (zoneChannel0to15 & 0x0f), 71, val0to127 & 0x7f]
}
