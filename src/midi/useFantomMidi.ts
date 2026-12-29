import { useCallback, useEffect, useRef, useState } from 'react'
import {
  buildBeatDisplaySysex,
  buildButtonLedCC,
  buildClipCellNote,
  buildCutoffCC,
  buildPadColorNote,
  buildResonanceCC,
  buildSceneButtonNote,
  buildSceneNamesSysex,
  buildTempoDisplaySysex,
  buildTrackInfoSysex,
  buildTrackPanCC,
  buildTrackVolumeCC,
  CLIP_STATE,
  DAW_BUTTON_CC,
  DAW_CTRL_INITIATE,
  FANTOM_COLORS,
  isRefreshRequest,
  type FantomTrackHeader,
} from './fantomProtocol'

export interface MidiLogEntry {
  id: number
  time: string
  port: 'MAIN' | 'DAW_CTRL' | 'SYS'
  direction: 'IN' | 'OUT'
  summary: string
  hex: string
}

export interface FantomRemoteAction {
  type:
    | 'select_module'
    | 'clip_tap'
    | 'pad_hit'
    | 'play'
    | 'stop'
    | 'metronome'
    | 'prev_step'
    | 'next_step'
    | 'nav_up'
    | 'nav_down'
    | 'knob_turn'
  index?: number
  row?: number
  col?: number
  value?: number
}

export interface ScreenSnapshot {
  tracks: FantomTrackHeader[]
  scenes: string[]
  beatText: string
  tempoText: string
  grid: number[][] // 8x6 CLIP_STATE values
  pads: number[] // 16 color codes
  activeSceneRow: number
  playLit: boolean
  metronomeLit: boolean
}

export interface NoteEvent {
  type: 'on' | 'off'
  note: number
  velocity: number
}

export function useFantomMidi(onRemoteAction?: (action: FantomRemoteAction) => void) {
  const [supported] = useState<boolean>(
    () => typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function',
  )
  const [connected, setConnected] = useState(false)
  const [sysexGranted, setSysexGranted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [portsFound, setPortsFound] = useState<{
    mainIn?: string
    mainOut?: string
    dawIn?: string
    dawOut?: string
  }>({})
  const [activeNotes, setActiveNotes] = useState<number[]>([])
  const [sustainDown, setSustainDown] = useState(false)
  const [lastVelocity, setLastVelocity] = useState<number>(0)
  const [midiLog, setMidiLog] = useState<MidiLogEntry[]>([])
  const [dawSynced, setDawSynced] = useState(false)

  const accessRef = useRef<MIDIAccess | null>(null)
  const mainInRef = useRef<MIDIInput | null>(null)
  const mainOutRef = useRef<MIDIOutput | null>(null)
  const dawInRef = useRef<MIDIInput | null>(null)
  const dawOutRef = useRef<MIDIOutput | null>(null)
  const activeNotesSetRef = useRef<Set<number>>(new Set())
  const lastSnapshotRef = useRef<ScreenSnapshot | null>(null)
  const logIdRef = useRef(1)
  const noteListenersRef = useRef(new Set<(e: NoteEvent) => void>())
  const portKeyRef = useRef('')
  const onActionRef = useRef(onRemoteAction)
  onActionRef.current = onRemoteAction

  /** Every key press and release as it happens. State alone would miss quick taps. */
  const onNote = useCallback((fn: (e: NoteEvent) => void) => {
    noteListenersRef.current.add(fn)
    return () => {
      noteListenersRef.current.delete(fn)
    }
  }, [])

  const appendLog = useCallback(
    (port: MidiLogEntry['port'], direction: MidiLogEntry['direction'], summary: string, data?: Iterable<number>) => {
      const hex = data
        ? Array.from(data)
            .slice(0, 20)
            .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
            .join(' ')
        : ''
      const entry: MidiLogEntry = {
        id: logIdRef.current++,
        time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        port,
        direction,
        summary,
        hex,
      }
      setMidiLog((prev) => [entry, ...prev].slice(0, 60))
    },
    [],
  )

  const sendDaw = useCallback(
    (bytes: number[], logLabel?: string) => {
      const out = dawOutRef.current
      if (!out) return false
      try {
        out.send(bytes)
        if (logLabel) appendLog('DAW_CTRL', 'OUT', logLabel, bytes)
        return true
      } catch (e) {
        appendLog('SYS', 'OUT', `DAW send error: ${(e as Error).message}`)
        return false
      }
    },
    [appendLog],
  )

  const sendMain = useCallback(
    (bytes: number[], logLabel?: string) => {
      const out = mainOutRef.current
      if (!out) return false
      try {
        out.send(bytes)
        if (logLabel) appendLog('MAIN', 'OUT', logLabel, bytes)
        return true
      } catch (e) {
        appendLog('SYS', 'OUT', `MAIN send error: ${(e as Error).message}`)
        return false
      }
    },
    [appendLog],
  )

  const pushFullScreen = useCallback(
    (snap: ScreenSnapshot) => {
      lastSnapshotRef.current = snap
      if (!dawOutRef.current) return
      sendDaw(buildTrackInfoSysex(snap.tracks), `Screen Tracks (${snap.tracks.map((t) => t.name).join(', ')})`)
      sendDaw(buildSceneNamesSysex(snap.scenes))
      sendDaw(buildBeatDisplaySysex(snap.beatText), `Beat Display -> "${snap.beatText}"`)
      sendDaw(buildTempoDisplaySysex(snap.tempoText))

      for (let r = 0; r < 8; r++) {
        sendDaw(buildSceneButtonNote(r, r === snap.activeSceneRow ? CLIP_STATE.CLIP_TRIGGERED_PLAY : CLIP_STATE.CLIP_STOPPED))
        for (let c = 0; c < 6; c++) {
          const st = snap.grid[r]?.[c] ?? CLIP_STATE.EMPTY
          sendDaw(buildClipCellNote(r, c, st))
        }
      }

      for (let i = 0; i < 6; i++) {
        sendDaw(buildTrackVolumeCC(i, 96))
        sendDaw(buildTrackPanCC(i, 64))
      }

      for (let p = 0; p < 16; p++) {
        sendDaw(buildPadColorNote(p, snap.pads[p] ?? FANTOM_COLORS.OFF))
      }

      sendDaw(buildButtonLedCC(DAW_BUTTON_CC.PLAY, snap.playLit ? 1 : 0))
      sendDaw(buildButtonLedCC(DAW_BUTTON_CC.METRONOME, snap.metronomeLit ? 1 : 0))
    },
    [sendDaw],
  )

  const setBeatDisplay = useCallback(
    (text: string) => {
      if (lastSnapshotRef.current) {
        lastSnapshotRef.current = { ...lastSnapshotRef.current, beatText: text }
      }
      sendDaw(buildBeatDisplaySysex(text), `Top Bar -> "${text}"`)
    },
    [sendDaw],
  )

  const setTempoDisplay = useCallback(
    (bpm: number) => {
      const txt = bpm.toFixed(2).slice(0, 6)
      if (lastSnapshotRef.current) {
        lastSnapshotRef.current = { ...lastSnapshotRef.current, tempoText: txt }
      }
      sendDaw(buildTempoDisplaySysex(txt))
    },
    [sendDaw],
  )

  const setSinglePadColor = useCallback(
    (padIndex: number, colorCode: number) => {
      if (lastSnapshotRef.current) {
        const pads = [...lastSnapshotRef.current.pads]
        pads[padIndex] = colorCode
        lastSnapshotRef.current = { ...lastSnapshotRef.current, pads }
      }
      sendDaw(buildPadColorNote(padIndex, colorCode))
    },
    [sendDaw],
  )

  /** Temporary pad colours. Call restorePads to go back to the remote layout. */
  const setAllPadsColor = useCallback(
    (colors: number[]) => {
      for (let i = 0; i < 16; i++) {
        sendDaw(buildPadColorNote(i, colors[i] ?? 0))
      }
    },
    [sendDaw],
  )

  const restorePads = useCallback(() => {
    const pads = lastSnapshotRef.current?.pads ?? []
    for (let i = 0; i < 16; i++) sendDaw(buildPadColorNote(i, pads[i] ?? 0))
  }, [sendDaw])

  const flashTimerRef = useRef<number | null>(null)
  const flashPads = useCallback(
    (colorCode: number, durationMs = 260) => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
      for (let i = 0; i < 16; i++) sendDaw(buildPadColorNote(i, colorCode))
      flashTimerRef.current = window.setTimeout(restorePads, durationMs)
    },
    [restorePads, sendDaw],
  )

  const runRainbowWave = useCallback(() => {
    const palette = [
      FANTOM_COLORS.RED,
      FANTOM_COLORS.ORANGE,
      FANTOM_COLORS.YELLOW,
      FANTOM_COLORS.GREEN,
      FANTOM_COLORS.LIGHT_BLUE,
      FANTOM_COLORS.DARK_BLUE,
      FANTOM_COLORS.PURPLE,
      FANTOM_COLORS.MAGENTA,
    ]
    appendLog('DAW_CTRL', 'OUT', 'Running 16-Pad RGB Rainbow Wave!')
    let frame = 0
    const timer = window.setInterval(() => {
      for (let i = 0; i < 16; i++) {
        sendDaw(buildPadColorNote(i, palette[(i + frame) % palette.length]))
      }
      frame++
      if (frame > 16) {
        window.clearInterval(timer)
        if (lastSnapshotRef.current) {
          for (let i = 0; i < 16; i++) {
            sendDaw(buildPadColorNote(i, lastSnapshotRef.current.pads[i] ?? 0))
          }
        }
      }
    }, 85)
  }, [appendLog, sendDaw])

  const setTransportLeds = useCallback(
    (playLit: boolean, metronomeLit: boolean) => {
      sendDaw(buildButtonLedCC(DAW_BUTTON_CC.PLAY, playLit ? 1 : 0))
      sendDaw(buildButtonLedCC(DAW_BUTTON_CC.METRONOME, metronomeLit ? 1 : 0))
    },
    [sendDaw],
  )

  const sendFantomCutoff = useCallback(
    (zoneChannel0to15: number, value: number) => {
      sendMain(buildCutoffCC(zoneChannel0to15, value), `Zone ${zoneChannel0to15 + 1} Cutoff -> ${value}`)
    },
    [sendMain],
  )

  const sendFantomResonance = useCallback(
    (zoneChannel0to15: number, value: number) => {
      sendMain(buildResonanceCC(zoneChannel0to15, value), `Zone ${zoneChannel0to15 + 1} Resonance -> ${value}`)
    },
    [sendMain],
  )

  const playNoteOnFantom = useCallback(
    (midiNote: number, velocity = 82, durationMs = 450, channel0to15 = 0) => {
      sendMain([0x90 | (channel0to15 & 0x0f), midiNote & 0x7f, velocity & 0x7f])
      window.setTimeout(() => {
        sendMain([0x80 | (channel0to15 & 0x0f), midiNote & 0x7f, 0])
      }, durationMs)
    },
    [sendMain],
  )

  const attachPorts = useCallback(
    (access: MIDIAccess) => {
      const inputs = Array.from(access.inputs.values())
      const outputs = Array.from(access.outputs.values())

      const findMain = <T extends MIDIPort>(list: T[]) =>
        list.find((p) => {
          const n = (p.name || '').toUpperCase()
          return n.includes('FANTOM') && !n.includes('DAW') && !n.includes('MIDI IN') && !n.includes('MIDI OUT')
        }) || list.find((p) => (p.name || '').toUpperCase().includes('FANTOM') && !(p.name || '').toUpperCase().includes('DAW'))

      const findDaw = <T extends MIDIPort>(list: T[]) =>
        list.find((p) => (p.name || '').toUpperCase().includes('DAW CTRL'))

      // Opening a port fires statechange too. Skip it unless a device came or went,
      // otherwise every open would restart the DAW CTRL handshake.
      const key = [...inputs, ...outputs].map((p) => `${p.type}:${p.id}:${p.state}`).join('|')
      if (key === portKeyRef.current) return
      portKeyRef.current = key
      activeNotesSetRef.current.clear()
      setActiveNotes([])

      const mIn = findMain(inputs) || null
      const mOut = findMain(outputs) || null
      const dIn = findDaw(inputs) || null
      const dOut = findDaw(outputs) || null

      mainInRef.current = mIn
      mainOutRef.current = mOut
      dawInRef.current = dIn
      dawOutRef.current = dOut

      setPortsFound({
        mainIn: mIn?.name || undefined,
        mainOut: mOut?.name || undefined,
        dawIn: dIn?.name || undefined,
        dawOut: dOut?.name || undefined,
      })

      if (mIn) {
        mIn.onmidimessage = (ev) => {
          const data = ev.data
          if (!data || data.length === 0) return
          const status = data[0] & 0xf0
          if (status === 0x90 && data[2] > 0) {
            activeNotesSetRef.current.add(data[1])
            setActiveNotes(Array.from(activeNotesSetRef.current).sort((a, b) => a - b))
            setLastVelocity(data[2])
            noteListenersRef.current.forEach((fn) => fn({ type: 'on', note: data[1], velocity: data[2] }))
          } else if (status === 0x80 || (status === 0x90 && data[2] === 0)) {
            activeNotesSetRef.current.delete(data[1])
            setActiveNotes(Array.from(activeNotesSetRef.current).sort((a, b) => a - b))
            noteListenersRef.current.forEach((fn) => fn({ type: 'off', note: data[1], velocity: 0 }))
          } else if (status === 0xb0 && data[1] === 64) {
            setSustainDown(data[2] >= 64)
          } else if (status === 0xb0) {
            appendLog('MAIN', 'IN', `CC #${data[1]} = ${data[2]}`, data)
          }
        }
      }

      if (dIn) {
        dIn.onmidimessage = (ev) => {
          const data = ev.data
          if (!data || data.length === 0) return
          if (isRefreshRequest(data)) {
            setDawSynced(true)
            appendLog('DAW_CTRL', 'IN', 'FANTOM REFRESH_REQUEST -> syncing live screen & pads!', data)
            if (lastSnapshotRef.current) {
              pushFullScreen(lastSnapshotRef.current)
            }
            return
          }

          const status = data[0]
          // Scene Launch tap on FANTOM touchscreen (Ch 1, Note 0..7)
          if (status === 0x90 && data[2] > 0 && data[1] <= 7) {
            appendLog('DAW_CTRL', 'IN', `Touchscreen Scene Row ${data[1] + 1} tapped`, data)
            onActionRef.current?.({ type: 'select_module', index: data[1] })
            return
          }
          // Clip Grid tap on FANTOM touchscreen (Ch 1, Note 8..55)
          if (status === 0x90 && data[2] > 0 && data[1] >= 8 && data[1] <= 55) {
            const idx = data[1] - 8
            const row = Math.floor(idx / 6)
            const col = idx % 6
            appendLog('DAW_CTRL', 'IN', `Touchscreen Clip [Row ${row + 1}, Track ${col + 1}] tapped`, data)
            onActionRef.current?.({ type: 'clip_tap', row, col })
            return
          }
          // Physical 16 RGB Pads (Ch 10 = 0x99, Note 60..75)
          if (status === 0x99 && data[2] > 0 && data[1] >= 60 && data[1] <= 75) {
            const padIdx = data[1] - 60
            appendLog('DAW_CTRL', 'IN', `Physical RGB Pad ${padIdx + 1} hit (vel ${data[2]})`, data)
            onActionRef.current?.({ type: 'pad_hit', index: padIdx, value: data[2] })
            return
          }
          // Transport / Nav buttons (Ch 1 CC = 0xB0)
          if (status === 0xb0 && data[2] > 0) {
            const cc = data[1]
            if (cc === DAW_BUTTON_CC.PLAY) onActionRef.current?.({ type: 'play' })
            else if (cc === DAW_BUTTON_CC.STOP) onActionRef.current?.({ type: 'stop' })
            else if (cc === DAW_BUTTON_CC.METRONOME) onActionRef.current?.({ type: 'metronome' })
            else if (cc === DAW_BUTTON_CC.LEFT) onActionRef.current?.({ type: 'prev_step' })
            else if (cc === DAW_BUTTON_CC.RIGHT) onActionRef.current?.({ type: 'next_step' })
            else if (cc === DAW_BUTTON_CC.UP) onActionRef.current?.({ type: 'nav_up' })
            else if (cc === DAW_BUTTON_CC.DOWN) onActionRef.current?.({ type: 'nav_down' })
            else if (cc >= 16 && cc <= 23) onActionRef.current?.({ type: 'knob_turn', index: cc - 16, value: data[2] })
            appendLog('DAW_CTRL', 'IN', `Button/Knob CC #${cc} = ${data[2]}`, data)
          }
        }
      }

      if (dOut) {
        sendDaw(DAW_CTRL_INITIATE, 'Sent DAW CTRL Handshake (INITIATE_CONNECTION)')
        window.setTimeout(() => {
          if (lastSnapshotRef.current) pushFullScreen(lastSnapshotRef.current)
        }, 280)
      }

      const found = Boolean(mIn || dIn)
      setConnected(found)
      if (!found) setDawSynced(false)
      setError(found ? null : 'No FANTOM found. Check that it’s on and the USB cable is in.')
    },
    [appendLog, pushFullScreen, sendDaw],
  )

  const connect = useCallback(async () => {
    portKeyRef.current = ''
    if (!supported) {
      setError('This browser can’t talk to the piano. Open the page in Chrome or Edge.')
      return
    }
    setError(null)
    try {
      const access = await navigator.requestMIDIAccess({ sysex: true })
      accessRef.current = access
      setSysexGranted(access.sysexEnabled)
      appendLog('SYS', 'IN', `Web MIDI granted (sysex=${access.sysexEnabled}). Scanning ports...`)
      attachPorts(access)
      access.onstatechange = () => {
        attachPorts(access)
      }
    } catch {
      setError(
        'The browser blocked MIDI. Allow it from the icon beside the address, then try again.',
      )
    }
  }, [appendLog, attachPorts, supported])

  // Permission lasts between visits, so later visits connect without a click.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: 'midi', sysex: true } as unknown as PermissionDescriptor)
      .then((p) => {
        if (p.state === 'granted') void connect()
      })
      .catch(() => {})
  }, [connect])

  const reconnectDawCtrl = useCallback(() => {
    if (!dawOutRef.current) return
    sendDaw(DAW_CTRL_INITIATE, 'Re-sent DAW CTRL Handshake')
    window.setTimeout(() => {
      if (lastSnapshotRef.current) pushFullScreen(lastSnapshotRef.current)
    }, 260)
  }, [pushFullScreen, sendDaw])

  // Clean up on unmount (keep DAW CTRL alive on reload? No, just clear handlers cleanly)
  useEffect(() => {
    return () => {
      if (mainInRef.current) mainInRef.current.onmidimessage = null
      if (dawInRef.current) dawInRef.current.onmidimessage = null
    }
  }, [])

  return {
    supported,
    connected,
    sysexGranted,
    dawSynced,
    error,
    portsFound,
    activeNotes,
    sustainDown,
    lastVelocity,
    midiLog,
    connect,
    reconnectDawCtrl,
    pushFullScreen,
    setBeatDisplay,
    setTempoDisplay,
    setSinglePadColor,
    setAllPadsColor,
    flashPads,
    restorePads,
    onNote,
    runRainbowWave,
    setTransportLeds,
    sendFantomCutoff,
    sendFantomResonance,
    playNoteOnFantom,
    clearLog: () => setMidiLog([]),
  }
}
