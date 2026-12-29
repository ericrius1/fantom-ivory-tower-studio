import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Cloud,
  Copy,
  Cpu,
  ExternalLink,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  Play,
  Sliders,
  Sparkles,
  Timer,
  Usb,
  PlayCircle,
} from 'lucide-react'
import { synthAudio } from './audio/synthEngine'
import { FantomPadGrid } from './components/FantomPadGrid'
import { FantomTouchscreenPreview } from './components/FantomTouchscreenPreview'
import { HardwareLabModal } from './components/HardwareLabModal'
import { NotesPanel } from './components/NotesPanel'
import { PracticeDrillCard } from './components/PracticeDrillCard'
import { SyncSettingsModal } from './components/SyncSettingsModal'
import {
  CURRICULUM_MODULES,
  detectChordName,
  FANTOM_TRACK_HEADERS,
  SONG_METADATA,
} from './data/curriculum'
import { CLIP_STATE, FANTOM_COLORS } from './midi/fantomProtocol'
import { type FantomRemoteAction, type ScreenSnapshot, useFantomMidi } from './midi/useFantomMidi'
import {
  buildAiContextSnapshot,
  createInitialModuleProgress,
  createNewPrivateGist,
  loadGistConfig,
  loadLocalJourney,
  pullJourneyFromGist,
  pushJourneyToGist,
  saveGistConfig,
  saveLocalJourney,
} from './sync/progressStore'
import type { GistSyncConfig, JourneyState, MasteryLevel } from './types/curriculum'

function getModuleIdFromHash(): string | null {
  const hash = window.location.hash
  const m = hash.match(/module\/([a-z0-9-]+)/i)
  if (m && CURRICULUM_MODULES.some((mod) => mod.id === m[1])) {
    return m[1]
  }
  return null
}

const REMOTE_PAD_COLORS = [
  FANTOM_COLORS.YELLOW,
  FANTOM_COLORS.LIGHT_BLUE,
  FANTOM_COLORS.RED,
  FANTOM_COLORS.ORANGE,
  FANTOM_COLORS.GREEN,
  FANTOM_COLORS.PURPLE,
  FANTOM_COLORS.DARK_BLUE,
  FANTOM_COLORS.GREEN,
  FANTOM_COLORS.GREEN,
  FANTOM_COLORS.CYAN,
  FANTOM_COLORS.YELLOW,
  FANTOM_COLORS.ORANGE,
  FANTOM_COLORS.LIGHT_BLUE,
  FANTOM_COLORS.LIGHT_BLUE,
  FANTOM_COLORS.MAGENTA,
  FANTOM_COLORS.RED,
]

export function App() {
  const [journey, setJourney] = useState<JourneyState>(() => {
    const loaded = loadLocalJourney()
    const hashMod = getModuleIdFromHash()
    if (hashMod) return { ...loaded, currentModuleId: hashMod }
    return loaded
  })

  const [gistConfig, setGistConfig] = useState<GistSyncConfig>(() => {
    const cfg = loadGistConfig()
    const params = new URLSearchParams(window.location.search)
    const urlGist = params.get('gist')
    if (urlGist && !cfg.gistId) {
      const updated = { ...cfg, gistId: urlGist }
      saveGistConfig(updated)
      return updated
    }
    return cfg
  })

  const [activeDrillIdx, setActiveDrillIdx] = useState(0)
  const [standMode, setStandMode] = useState(false)
  const [showYoutubeEmbed, setShowYoutubeEmbed] = useState(false)
  const [ytStartSec, setYtStartSec] = useState(0)
  const [metronomeOn, setMetronomeOn] = useState(false)
  const [beatDisplayText, setBeatDisplayText] = useState('IVORY')
  const [tempoDisplayBpm, setTempoDisplayBpm] = useState(123)
  const [sendAudioToFantom, setSendAudioToFantom] = useState(false)
  const [hardwareLabOpen, setHardwareLabOpen] = useState(false)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const [syncError, setSyncError] = useState<string | null>(null)
  const [copiedContext, setCopiedContext] = useState(false)
  const [externalStepDelta, setExternalStepDelta] = useState({ seq: 0, delta: 0 })
  const [externalPlayToggle, setExternalPlayToggle] = useState(0)
  const [practiceTimerRunning, setPracticeTimerRunning] = useState(false)

  const syncTimeoutRef = useRef<number | null>(null)
  const metroRef = useRef<number | null>(null)
  const beatCountRef = useRef(0)

  const currentModuleIdx = useMemo(() => {
    const idx = CURRICULUM_MODULES.findIndex((m) => m.id === journey.currentModuleId)
    return idx >= 0 ? idx : 0
  }, [journey.currentModuleId])

  const currentModule = CURRICULUM_MODULES[currentModuleIdx]
  const currentProgress = journey.modules[currentModule.id] || createInitialModuleProgress()

  // Keep URL hash synced with current module
  useEffect(() => {
    const targetHash = `#/module/${currentModule.id}`
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash)
    }
    setActiveDrillIdx(0)
    setTempoDisplayBpm(currentModule.bpm)
    setBeatDisplayText(currentModule.shortCode.slice(0, 6))
  }, [currentModule.id, currentModule.bpm, currentModule.shortCode])

  useEffect(() => {
    const onHashChange = () => {
      const id = getModuleIdFromHash()
      if (id) {
        setJourney((prev) => ({ ...prev, currentModuleId: id }))
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Persist locally & debounced Gist auto-sync
  const updateJourney = useCallback(
    (updater: (prev: JourneyState) => JourneyState) => {
      setJourney((prev) => {
        const next = { ...updater(prev), updatedAt: new Date().toISOString() }
        saveLocalJourney(next)
        return next
      })
    },
    [],
  )

  useEffect(() => {
    if (!gistConfig.autoSync || !gistConfig.gistId || !gistConfig.token) return
    if (syncTimeoutRef.current) window.clearTimeout(syncTimeoutRef.current)
    syncTimeoutRef.current = window.setTimeout(async () => {
      setSyncStatus('syncing')
      setSyncError(null)
      try {
        await pushJourneyToGist(gistConfig, journey)
        const now = new Date().toISOString()
        setGistConfig((prev) => {
          const next = { ...prev, lastSyncedAt: now }
          saveGistConfig(next)
          return next
        })
        setSyncStatus('synced')
      } catch (e) {
        setSyncStatus('error')
        setSyncError((e as Error).message)
      }
    }, 2000)
    return () => {
      if (syncTimeoutRef.current) window.clearTimeout(syncTimeoutRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey])

  // Pull from Gist once on mount if Gist ID is configured
  useEffect(() => {
    if (!gistConfig.gistId) return
    let cancelled = false
    ;(async () => {
      try {
        const remote = await pullJourneyFromGist(gistConfig)
        if (cancelled) return
        setJourney((local) => {
          const localTime = Date.parse(local.updatedAt || '0')
          const remoteTime = Date.parse(remote.updatedAt || '0')
          // Always merge remote coachNotes even if local edits are newer!
          const mergedCoach = remote.coachNotes?.length ? remote.coachNotes : local.coachNotes
          if (remoteTime > localTime) {
            const next = { ...remote, coachNotes: mergedCoach }
            saveLocalJourney(next)
            return next
          }
          const next = { ...local, coachNotes: mergedCoach }
          saveLocalJourney(next)
          return next
        })
        setSyncStatus('synced')
      } catch {
        // Offline or private gist without token yet — silently fall back to localStorage
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Practice minute timer
  useEffect(() => {
    if (!practiceTimerRunning) return
    const timer = window.setInterval(() => {
      updateJourney((prev) => {
        const mp = prev.modules[prev.currentModuleId] || createInitialModuleProgress()
        return {
          ...prev,
          totalPracticeMinutes: (prev.totalPracticeMinutes || 0) + 1,
          modules: {
            ...prev.modules,
            [prev.currentModuleId]: {
              ...mp,
              practiceMinutes: (mp.practiceMinutes || 0) + 1,
              lastPracticedAt: new Date().toISOString(),
            },
          },
        }
      })
    }, 60000)
    return () => window.clearInterval(timer)
  }, [practiceTimerRunning, updateJourney])

  // Remote FANTOM Actions (touchscreen taps, physical RGB pads, transport buttons!)
  const selectModuleByIndex = useCallback(
    (idx: number) => {
      const target = CURRICULUM_MODULES[Math.max(0, Math.min(CURRICULUM_MODULES.length - 1, idx))]
      if (target) {
        updateJourney((prev) => ({ ...prev, currentModuleId: target.id }))
      }
    },
    [updateJourney],
  )

  const midiActionHandlerRef = useRef<(action: FantomRemoteAction) => void>(() => {})

  const midi = useFantomMidi((action) => midiActionHandlerRef.current(action))

  // Build live ScreenSnapshot for FANTOM 6 EX Built-In Touchscreen + 16 RGB Pads
  const screenSnapshot = useMemo<ScreenSnapshot>(() => {
    const grid = CURRICULUM_MODULES.map((mod, rIdx) => {
      const mp = journey.modules[mod.id] || createInitialModuleProgress()
      const isCurrent = rIdx === currentModuleIdx
      return Array.from({ length: 6 }, (_, cIdx) => {
        if (mp.mastery === 'solid') return CLIP_STATE.CLIP_PLAYING // Glowing green row!
        if (isCurrent && cIdx === mod.fantomTrackHighlight) return CLIP_STATE.CLIP_TRIGGERED_PLAY
        if (isCurrent) return CLIP_STATE.CLIP_PLAYING
        if (mp.mastery === 'practicing' && cIdx <= mod.fantomTrackHighlight) return CLIP_STATE.CLIP_RECORDING
        return cIdx === mod.fantomTrackHighlight ? CLIP_STATE.CLIP_STOPPED : CLIP_STATE.EMPTY
      })
    })

    const pads = [...REMOTE_PAD_COLORS]
    // Highlight active module pad in bright Green
    pads[currentModuleIdx] = FANTOM_COLORS.GREEN

    return {
      tracks: FANTOM_TRACK_HEADERS,
      scenes: CURRICULUM_MODULES.map((m) => m.shortCode),
      beatText: beatDisplayText,
      tempoText: tempoDisplayBpm.toFixed(2).slice(0, 6),
      grid,
      pads,
      activeSceneRow: currentModuleIdx,
      playLit: metronomeOn,
      metronomeLit: metronomeOn,
    }
  }, [beatDisplayText, currentModuleIdx, journey.modules, metronomeOn, tempoDisplayBpm])

  // Push snapshot to FANTOM whenever module/mastery/connection updates
  useEffect(() => {
    if (midi.connected) {
      midi.pushFullScreen(screenSnapshot)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [midi.connected, currentModuleIdx, journey.modules])

  // Wire up remote handler
  midiActionHandlerRef.current = (action: FantomRemoteAction) => {
    switch (action.type) {
      case 'select_module':
        if (typeof action.index === 'number') selectModuleByIndex(action.index)
        break
      case 'clip_tap':
        if (typeof action.row === 'number') selectModuleByIndex(action.row)
        break
      case 'pad_hit':
        if (typeof action.index === 'number') {
          if (action.index < 8) selectModuleByIndex(action.index)
          else if (action.index === 8) setExternalPlayToggle((n) => n + 1)
          else if (action.index === 11) setMetronomeOn((m) => !m)
          else if (action.index === 12) setExternalStepDelta((s) => ({ seq: s.seq + 1, delta: -1 }))
          else if (action.index === 13) setExternalStepDelta((s) => ({ seq: s.seq + 1, delta: 1 }))
          else if (action.index === 14) midi.runRainbowWave()
          else if (action.index === 15) midi.pushFullScreen(screenSnapshot)
        }
        break
      case 'play':
        setExternalPlayToggle((n) => n + 1)
        break
      case 'stop':
        setMetronomeOn(false)
        break
      case 'metronome':
        setMetronomeOn((m) => !m)
        break
      case 'prev_step':
        setExternalStepDelta((s) => ({ seq: s.seq + 1, delta: -1 }))
        break
      case 'next_step':
        setExternalStepDelta((s) => ({ seq: s.seq + 1, delta: 1 }))
        break
      case 'nav_up':
        selectModuleByIndex(currentModuleIdx - 1)
        break
      case 'nav_down':
        selectModuleByIndex(currentModuleIdx + 1)
        break
    }
  }

  // Metronome loop (also pulses FANTOM Pad 12 & Transport LED!)
  useEffect(() => {
    if (!metronomeOn) {
      if (metroRef.current) {
        window.clearInterval(metroRef.current)
        metroRef.current = null
      }
      midi.setTransportLeds(false, false)
      return
    }
    beatCountRef.current = 0
    const ms = (60 / tempoDisplayBpm) * 1000
    midi.setTransportLeds(true, true)
    const tick = () => {
      const b = beatCountRef.current % 4
      synthAudio.playClick(b === 0)
      if (midi.connected) {
        midi.setSinglePadColor(11, b === 0 ? FANTOM_COLORS.GREEN : FANTOM_COLORS.YELLOW)
        window.setTimeout(() => midi.setSinglePadColor(11, FANTOM_COLORS.ORANGE), 110)
      }
      beatCountRef.current++
    }
    tick()
    metroRef.current = window.setInterval(tick, ms)
    return () => {
      if (metroRef.current) window.clearInterval(metroRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metronomeOn, tempoDisplayBpm, midi.connected])

  // Overall progress stats
  const stats = useMemo(() => {
    const totalCheckpoints = CURRICULUM_MODULES.reduce((acc, m) => acc + m.checkpointChecklist.length, 0)
    const doneCheckpoints = CURRICULUM_MODULES.reduce(
      (acc, m) => acc + (journey.modules[m.id]?.completedCheckpoints.length || 0),
      0,
    )
    const solidModules = CURRICULUM_MODULES.filter((m) => journey.modules[m.id]?.mastery === 'solid').length
    const pct = totalCheckpoints ? Math.round((doneCheckpoints / totalCheckpoints) * 100) : 0
    return { totalCheckpoints, doneCheckpoints, solidModules, pct }
  }, [journey.modules])

  const toggleCheckpoint = (checkpointId: string) => {
    updateJourney((prev) => {
      const mp = prev.modules[currentModule.id] || createInitialModuleProgress()
      const exists = mp.completedCheckpoints.includes(checkpointId)
      const nextChecks = exists
        ? mp.completedCheckpoints.filter((id) => id !== checkpointId)
        : [...mp.completedCheckpoints, checkpointId]
      const allDone = nextChecks.length === currentModule.checkpointChecklist.length
      const nextMastery: MasteryLevel = allDone
        ? 'solid'
        : nextChecks.length > 0 && mp.mastery === 'new'
          ? 'practicing'
          : mp.mastery
      if (!exists && allDone) {
        midi.runRainbowWave()
      }
      return {
        ...prev,
        modules: {
          ...prev.modules,
          [currentModule.id]: {
            ...mp,
            completedCheckpoints: nextChecks,
            mastery: nextMastery,
            lastPracticedAt: new Date().toISOString(),
          },
        },
      }
    })
  }

  const markDrillCompleted = useCallback(
    (drillId: string) => {
      updateJourney((prev) => {
        const mp = prev.modules[currentModule.id] || createInitialModuleProgress()
        if (mp.completedDrills.includes(drillId)) return prev
        return {
          ...prev,
          modules: {
            ...prev.modules,
            [currentModule.id]: {
              ...mp,
              completedDrills: [...mp.completedDrills, drillId],
              mastery: mp.mastery === 'new' ? 'practicing' : mp.mastery,
              lastPracticedAt: new Date().toISOString(),
            },
          },
        }
      })
    },
    [currentModule.id, updateJourney],
  )

  const handleStepFocus = useCallback(
    (code: string, bpm: number) => {
      setBeatDisplayText(code)
      setTempoDisplayBpm(bpm)
      if (midi.connected) {
        midi.setBeatDisplay(code)
        midi.setTempoDisplay(bpm)
      }
    },
    [midi],
  )

  const handleSuccessFeedback = useCallback(
    (label: string) => {
      if (midi.connected) {
        midi.flashPadsFeedback(FANTOM_COLORS.GREEN, label, 460)
      }
    },
    [midi],
  )

  const handleCopyAiContext = async () => {
    const text = buildAiContextSnapshot(journey, currentModule.id)
    try {
      await navigator.clipboard.writeText(text)
      setCopiedContext(true)
      window.setTimeout(() => setCopiedContext(false), 2200)
    } catch {
      window.prompt('Copy this AI context snapshot:', text)
    }
  }

  const liveChord = useMemo(() => detectChordName(midi.activeNotes), [midi.activeNotes])
  const moduleCoachNotes = useMemo(
    () => journey.coachNotes.filter((n) => n.moduleId === currentModule.id || n.moduleId === 'all'),
    [currentModule.id, journey.coachNotes],
  )

  const activeDrill = currentModule.drills[activeDrillIdx] || currentModule.drills[0]

  return (
    <div className={`min-h-screen text-slate-100 ${standMode ? 'stand-mode' : ''}`}>
      {/* Sticky Top Hardware Command Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#090c14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/25 to-rose-500/20 text-amber-300 shadow-lg shadow-amber-500/10">
              <Music className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                  FANTOM 6 EX <span className="text-amber-400">×</span> The Ivory Tower
                </h1>
                <span className="hidden rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
                  Luke P Cunningham Tribute Remix
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                <span>{stats.pct}% Journey Complete</span>
                <span>•</span>
                <span>Module {currentModule.number}/8</span>
                {liveChord && (
                  <>
                    <span>•</span>
                    <span className="text-emerald-300">Live: {liveChord}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Hardware & Studio Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Connect FANTOM Button */}
            <button
              type="button"
              onClick={midi.connect}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                midi.connected
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 led-glow-emerald'
                  : 'border-amber-500/60 bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg shadow-amber-500/20'
              }`}
            >
              <Usb className="h-4 w-4" />
              {midi.connected ? (midi.dawSynced ? 'FANTOM Live + Screen' : 'FANTOM Connected') : 'Connect FANTOM'}
            </button>

            {/* Metronome */}
            <button
              type="button"
              onClick={() => setMetronomeOn((m) => !m)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-mono text-xs font-semibold transition ${
                metronomeOn
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {tempoDisplayBpm} BPM
            </button>

            {/* Hardware Lab */}
            <button
              type="button"
              onClick={() => setHardwareLabOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
            >
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden md:inline">Hardware Lab</span>
            </button>

            {/* Cloud Sync */}
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                syncStatus === 'synced'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : syncStatus === 'error'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {syncStatus === 'syncing'
                  ? 'Syncing…'
                  : syncStatus === 'synced'
                    ? 'Gist Synced'
                    : gistConfig.gistId
                      ? 'Cloud Sync'
                      : 'Setup Cloud Sync'}
              </span>
            </button>

            {/* Quick Copy AI Context */}
            <button
              type="button"
              onClick={handleCopyAiContext}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
              title="Copy your exact current module, progress, and questions for AI chat"
            >
              {copiedContext ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-cyan-400" />}
              <span className="hidden lg:inline">{copiedContext ? 'Copied!' : 'Ask AI'}</span>
            </button>

            {/* Music Stand Mode */}
            <button
              type="button"
              onClick={() => setStandMode((s) => !s)}
              title="Expand to distraction-free Music Stand view"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                standMode
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {standMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{standMode ? 'Exit Stand Mode' : 'Music Stand'}</span>
            </button>
          </div>
        </div>

        {/* MIDI error banner if any */}
        {midi.error && (
          <div className="border-t border-rose-500/30 bg-rose-950/50 px-4 py-2 text-center text-xs text-rose-200">
            {midi.error}
          </div>
        )}
      </header>

      {/* Main Studio Grid */}
      <div
        className={`mx-auto grid max-w-[1680px] gap-6 px-4 py-6 ${
          standMode ? 'grid-cols-1 max-w-6xl' : 'lg:grid-cols-[290px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)_340px]'
        }`}
      >
        {/* LEFT RAIL: Journey Map + Reference Track */}
        {!standMode && (
          <aside className="space-y-4">
            {/* Overall Progress Card */}
            <div className="rounded-2xl border border-slate-800 bg-[#10141f] p-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">Journey Mastery</span>
                <span className="font-display text-xl font-bold text-amber-300">{stats.pct}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-cyan-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                <span>
                  {stats.doneCheckpoints}/{stats.totalCheckpoints} checkpoints
                </span>
                <button
                  type="button"
                  onClick={() => setPracticeTimerRunning((r) => !r)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                    practiceTimerRunning
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Timer className="h-3 w-3" />
                  {journey.totalPracticeMinutes}m {practiceTimerRunning ? '(ON)' : '(Start)'}
                </button>
              </div>
            </div>

            {/* Song Reference Video Player */}
            <div className="rounded-2xl border border-slate-800 bg-[#10141f] p-3.5 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PlayCircle className="h-4 w-4 text-rose-400" />
                  <span className="font-display text-xs font-semibold text-white">Reference Remix</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setYtStartSec(currentModule.youtubeStartSeconds)
                      setShowYoutubeEmbed((v) => !v)
                    }}
                    className="rounded-md bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-200 hover:bg-rose-500/30"
                  >
                    {showYoutubeEmbed ? 'Hide' : `Play @ ${currentModule.timestampLabel.split(' ')[0]}`}
                  </button>
                  <a
                    href={`${SONG_METADATA.youtubeUrl}&t=${currentModule.youtubeStartSeconds}s`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-500 hover:text-slate-300"
                    title="Open on YouTube"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
              {showYoutubeEmbed && (
                <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-800">
                  <iframe
                    key={ytStartSec}
                    className="aspect-video w-full"
                    src={`https://www.youtube.com/embed/${SONG_METADATA.youtubeId}?start=${ytStartSec}&autoplay=1`}
                    title="The Ivory Tower Tribute Remix"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
            </div>

            {/* 8 Modules Nav List */}
            <nav className="space-y-1.5">
              {CURRICULUM_MODULES.map((mod) => {
                const mp = journey.modules[mod.id] || createInitialModuleProgress()
                const active = mod.id === currentModule.id
                const doneCount = mp.completedCheckpoints.length
                const totalCount = mod.checkpointChecklist.length

                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => updateJourney((prev) => ({ ...prev, currentModuleId: mod.id }))}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-amber-400/70 bg-gradient-to-r from-amber-500/15 via-[#151b2c] to-[#111624] shadow-lg'
                        : 'border-slate-800/80 bg-[#0e121c] hover:border-slate-700 hover:bg-[#131826]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        {mod.shortCode} • {mod.timestampLabel}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          mp.mastery === 'solid'
                            ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                            : mp.mastery === 'practicing'
                              ? 'bg-amber-400'
                              : 'bg-slate-700'
                        }`}
                      />
                    </div>
                    <div className="mt-1 font-display text-sm font-semibold leading-snug text-white">
                      {mod.title}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
                      <span>{mod.keySignature}</span>
                      <span>
                        {doneCount}/{totalCount} ✓
                      </span>
                    </div>
                  </button>
                )
              })}
            </nav>
          </aside>
        )}

        {/* CENTER STAGE: Glanceable Curriculum + Interactive Practice */}
        <main className="min-w-0 space-y-6">
          {/* Module Hero Header */}
          <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#121726] via-[#0f131f] to-[#0c1019] p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-0.5 font-mono text-xs font-bold text-amber-300">
                  MODULE {currentModule.number} OF {CURRICULUM_MODULES.length}
                </span>
                <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-xs text-cyan-200">
                  {currentModule.songAct}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                  {currentModule.timestampLabel} • {currentModule.keySignature} • {currentModule.bpm} BPM
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setYtStartSec(currentModule.youtubeStartSeconds)
                  setShowYoutubeEmbed(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Listen at {currentModule.timestampLabel.split(' ')[0]}
              </button>
            </div>

            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {currentModule.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300 sm:text-base">{currentModule.subtitle}</p>

            {/* Skill Chips */}
            <div className="mt-4 flex flex-wrap gap-2">
              {currentModule.fantomSkills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-xs text-slate-300"
                >
                  <Sparkles className="h-3 w-3 text-amber-400" /> {sk}
                </span>
              ))}
            </div>
          </section>

          {/* TR-REC 16-Step Sequencer (Module 3 Drums) */}
          {currentModule.trRecPattern && (
            <FantomPadGrid
              trRecPattern={currentModule.trRecPattern}
              fantomConnected={midi.connected}
              onStepChase={(_step, padCols) => {
                if (midi.connected) midi.setAllPadsColor(padCols)
              }}
              onStopChase={() => {
                if (midi.connected) midi.setAllPadsColor(screenSnapshot.pads)
              }}
            />
          )}

          {/* Interactive Practice Lab (with Drill Tabs if multiple) */}
          {currentModule.drills.length > 0 && (
            <section className="space-y-3">
              {currentModule.drills.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {currentModule.drills.map((d, idx) => {
                    const done = currentProgress.completedDrills.includes(d.id)
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setActiveDrillIdx(idx)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                          idx === activeDrillIdx
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-800 bg-[#10141f] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                        {d.title}
                      </button>
                    )
                  })}
                </div>
              )}

              {activeDrill && (
                <PracticeDrillCard
                  drill={activeDrill}
                  splitPointMidi={currentModule.splitPointMidi}
                  activeMidiNotes={midi.activeNotes}
                  fantomConnected={midi.connected}
                  isCompleted={currentProgress.completedDrills.includes(activeDrill.id)}
                  sendAudioToFantom={sendAudioToFantom}
                  onMarkCompleted={markDrillCompleted}
                  onStepFocus={handleStepFocus}
                  onSuccessFeedback={handleSuccessFeedback}
                  onPlayFantomNote={(n, v, dur) => midi.playNoteOnFantom(n, v, dur, 0)}
                  externalStepDelta={externalStepDelta}
                  externalPlayToggle={externalPlayToggle}
                />
              )}
            </section>
          )}

          {/* Plain-English Musical Concept Card */}
          <section className="rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-950/25 via-[#10141f] to-[#10141f] p-5 shadow-xl">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <BookOpen className="h-4 w-4" /> Plain-English Music & Synth Insight
            </div>
            <h3 className="mt-1.5 font-display text-lg font-bold text-white">
              {currentModule.plainEnglishTheory.heading}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{currentModule.plainEnglishTheory.body}</p>
            <div className="mt-3 rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-4 py-2.5 text-xs font-medium text-indigo-100">
              <strong className="text-indigo-300">Key Takeaway:</strong> {currentModule.plainEnglishTheory.takeaway}
            </div>
          </section>

          {/* Roland FANTOM 6 EX Hands-On Button Walkthrough */}
          <section className="rounded-2xl border border-slate-800 bg-[#10141f] p-5 shadow-xl">
            <div className="mb-4 flex items-center gap-2">
              <Sliders className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-lg font-bold text-white">On Your FANTOM 6 EX — Step-by-Step</h3>
            </div>

            <div className="space-y-3">
              {currentModule.fantomWalkthrough.map((step, i) => (
                <div
                  key={step.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4 transition hover:border-slate-700"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-mono text-xs font-bold text-amber-300">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-display text-sm font-semibold text-white">{step.title}</h4>
                      {/* Physical Button Trail */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {step.buttonPath.map((btn, bi) => (
                          <React.Fragment key={bi}>
                            <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                              {btn}
                            </span>
                            {bi < step.buttonPath.length - 1 && (
                              <span className="font-mono text-xs text-slate-600">→</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{step.detail}</p>
                      {step.whyItMatters && (
                        <p className="mt-1.5 text-[11px] text-cyan-300/90">
                          <strong>Why this matters:</strong> {step.whyItMatters}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Master 7-Zone Scene Blueprint (Module 1) */}
          {currentModule.zoneRecipes && (
            <section className="rounded-2xl border border-slate-800 bg-[#10141f] p-5 shadow-xl">
              <div className="mb-3 flex items-center gap-2">
                <Layers className="h-4 w-4 text-cyan-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  Your Master "IVORY TOWER" Scene Blueprint (Zones 1–10)
                </h3>
              </div>
              <p className="mb-4 text-xs text-slate-400">
                You don’t build all 7 Zones today—each module fills in one new layer until the whole remix comes alive!
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {currentModule.zoneRecipes.map((z) => (
                  <div key={z.zone} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-amber-300">
                        ZONE {z.zone} • {z.name}
                      </span>
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                        {z.engine}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-white">{z.patchIdea}</div>
                    <div className="mt-1 font-mono text-[10px] text-slate-500">Range: {z.keyRange}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{z.knobTip}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Module Checkpoint Checklist */}
          <section className="rounded-2xl border border-slate-800 bg-[#10141f] p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Module {currentModule.number} Checkpoints</h3>
              <span className="font-mono text-xs text-emerald-300">
                {currentProgress.completedCheckpoints.length} / {currentModule.checkpointChecklist.length} Done
              </span>
            </div>
            <div className="space-y-2">
              {currentModule.checkpointChecklist.map((chk) => {
                const checked = currentProgress.completedCheckpoints.includes(chk.id)
                return (
                  <button
                    key={chk.id}
                    type="button"
                    onClick={() => toggleCheckpoint(chk.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                      checked
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {checked ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 shrink-0 text-slate-600" />
                    )}
                    <span className={`text-sm ${checked ? 'line-through opacity-85' : ''}`}>{chk.text}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Module Prev / Next Navigation Footer */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <button
              type="button"
              disabled={currentModuleIdx === 0}
              onClick={() => selectModuleByIndex(currentModuleIdx - 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#10141f] px-4 py-3 text-sm font-semibold text-slate-200 hover:border-slate-600 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" /> Previous Module
            </button>
            <button
              type="button"
              disabled={currentModuleIdx === CURRICULUM_MODULES.length - 1}
              onClick={() => selectModuleByIndex(currentModuleIdx + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 disabled:opacity-35"
            >
              Next Module <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </main>

        {/* RIGHT CO-PILOT RAIL: FANTOM Screen Mirror, 16-Pad Remote & Notes */}
        {!standMode && (
          <aside className="space-y-4 lg:col-span-2 xl:col-span-1">
            <FantomTouchscreenPreview
              snapshot={screenSnapshot}
              connected={midi.connected}
              dawSynced={midi.dawSynced}
              onSelectSceneRow={selectModuleByIndex}
              onResync={() => midi.pushFullScreen(screenSnapshot)}
              onRainbowWave={midi.runRainbowWave}
            />

            <NotesPanel
              moduleTitle={currentModule.title}
              progress={currentProgress}
              coachNotes={moduleCoachNotes}
              copiedContext={copiedContext}
              onChangeMastery={(mastery) =>
                updateJourney((prev) => ({
                  ...prev,
                  modules: {
                    ...prev.modules,
                    [currentModule.id]: {
                      ...(prev.modules[currentModule.id] || createInitialModuleProgress()),
                      mastery,
                    },
                  },
                }))
              }
              onChangeNotes={(notes) =>
                updateJourney((prev) => ({
                  ...prev,
                  modules: {
                    ...prev.modules,
                    [currentModule.id]: {
                      ...(prev.modules[currentModule.id] || createInitialModuleProgress()),
                      notes,
                    },
                  },
                }))
              }
              onChangeAiQuestions={(aiQuestions) =>
                updateJourney((prev) => ({
                  ...prev,
                  modules: {
                    ...prev.modules,
                    [currentModule.id]: {
                      ...(prev.modules[currentModule.id] || createInitialModuleProgress()),
                      aiQuestions,
                    },
                  },
                }))
              }
              onCopyAiContext={handleCopyAiContext}
            />

            {!currentModule.trRecPattern && (
              <FantomPadGrid
                fantomConnected={midi.connected}
                onPadPress={(padIdx) => midiActionHandlerRef.current({ type: 'pad_hit', index: padIdx })}
              />
            )}
          </aside>
        )}
      </div>

      {/* Modals */}
      <HardwareLabModal
        open={hardwareLabOpen}
        onClose={() => setHardwareLabOpen(false)}
        connected={midi.connected}
        sysexGranted={midi.sysexGranted}
        dawSynced={midi.dawSynced}
        portsFound={midi.portsFound}
        midiLog={midi.midiLog}
        sendAudioToFantom={sendAudioToFantom}
        onToggleSendAudioToFantom={() => setSendAudioToFantom((v) => !v)}
        onConnect={midi.connect}
        onReconnectDaw={midi.reconnectDawCtrl}
        onSendBeatText={(txt) => {
          setBeatDisplayText(txt)
          midi.setBeatDisplay(txt)
        }}
        onSendTempo={(bpm) => {
          setTempoDisplayBpm(bpm)
          midi.setTempoDisplay(bpm)
        }}
        onPaintPad={midi.setSinglePadColor}
        onPaintAllPads={(c) => midi.setAllPadsColor(Array(16).fill(c))}
        onRainbowWave={midi.runRainbowWave}
        onSendCutoff={midi.sendFantomCutoff}
        onSendResonance={midi.sendFantomResonance}
        onClearLog={midi.clearLog}
      />

      <SyncSettingsModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        config={gistConfig}
        syncStatus={syncStatus}
        syncError={syncError}
        onSaveConfig={(cfg) => {
          setGistConfig(cfg)
          saveGistConfig(cfg)
        }}
        onPullNow={async () => {
          setSyncStatus('syncing')
          setSyncError(null)
          try {
            const remote = await pullJourneyFromGist(gistConfig)
            saveLocalJourney(remote)
            setJourney(remote)
            setSyncStatus('synced')
          } catch (e) {
            setSyncStatus('error')
            setSyncError((e as Error).message)
          }
        }}
        onPushNow={async () => {
          setSyncStatus('syncing')
          setSyncError(null)
          try {
            await pushJourneyToGist(gistConfig, journey)
            const now = new Date().toISOString()
            const next = { ...gistConfig, lastSyncedAt: now }
            setGistConfig(next)
            saveGistConfig(next)
            setSyncStatus('synced')
          } catch (e) {
            setSyncStatus('error')
            setSyncError((e as Error).message)
          }
        }}
        onCreateGist={async (tok) => {
          setSyncStatus('syncing')
          setSyncError(null)
          try {
            const newId = await createNewPrivateGist(tok, journey)
            const next: GistSyncConfig = {
              ...gistConfig,
              gistId: newId,
              token: tok,
              lastSyncedAt: new Date().toISOString(),
            }
            setGistConfig(next)
            saveGistConfig(next)
            setSyncStatus('synced')
          } catch (e) {
            setSyncStatus('error')
            setSyncError((e as Error).message)
          }
        }}
        onExportJson={() => {
          const blob = new Blob([JSON.stringify(journey, null, 2)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = 'fantom-ivory-tower-progress.json'
          a.click()
          URL.revokeObjectURL(url)
        }}
        onImportJson={(text) => {
          try {
            const parsed = JSON.parse(text) as JourneyState
            saveLocalJourney(parsed)
            setJourney(parsed)
          } catch (e) {
            setSyncError(`Invalid JSON file: ${(e as Error).message}`)
          }
        }}
      />
    </div>
  )
}

export default App
