import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  Repeat,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react'
import { synthAudio } from '../audio/synthEngine'
import { detectChordName, midiToNoteName } from '../data/curriculum'
import { FANTOM_COLORS } from '../midi/fantomProtocol'
import type { PracticeDrill } from '../types/curriculum'
import { PianoKeyboard61 } from './PianoKeyboard61'

interface PracticeDrillCardProps {
  drill: PracticeDrill
  splitPointMidi?: number
  activeMidiNotes: number[]
  fantomConnected: boolean
  isCompleted: boolean
  sendAudioToFantom: boolean
  onMarkCompleted: (drillId: string) => void
  onStepFocus?: (displayCode: string, bpm: number) => void
  onSuccessFeedback?: (label: string) => void
  onPlayFantomNote?: (midi: number, vel: number, durMs: number) => void
  externalStepDelta?: { seq: number; delta: number }
  externalPlayToggle?: number
}

export const PracticeDrillCard: React.FC<PracticeDrillCardProps> = ({
  drill,
  splitPointMidi,
  activeMidiNotes,
  fantomConnected,
  isCompleted,
  sendAudioToFantom,
  onMarkCompleted,
  onStepFocus,
  onSuccessFeedback,
  onPlayFantomNote,
  externalStepDelta,
  externalPlayToggle,
}) => {
  const [stepIdx, setStepIdx] = useState(0)
  const [waitMode, setWaitMode] = useState(true)
  const [octaveFlexible, setOctaveFlexible] = useState(true)
  const [speedPct, setSpeedPct] = useState<50 | 75 | 100>(75)
  const [isPlayingDemo, setIsPlayingDemo] = useState(false)
  const [loopDemo, setLoopDemo] = useState(true)
  const [justMatched, setJustMatched] = useState(false)
  const [streakCount, setStreakCount] = useState(0)

  const matchLockRef = useRef(false)
  const demoTimerRef = useRef<number | null>(null)
  const step = drill.steps[stepIdx] || drill.steps[0]
  const effectiveBpm = Math.round((drill.bpm * speedPct) / 100)

  useEffect(() => {
    setStepIdx(0)
    setIsPlayingDemo(false)
    setJustMatched(false)
    matchLockRef.current = false
  }, [drill.id])

  useEffect(() => {
    if (step) {
      onStepFocus?.(step.fantomDisplayCode, effectiveBpm)
    }
  }, [step, effectiveBpm, onStepFocus])

  // Handle remote FANTOM left/right step buttons
  useEffect(() => {
    if (!externalStepDelta || externalStepDelta.seq === 0) return
    setStepIdx((prev) => (prev + externalStepDelta.delta + drill.steps.length) % drill.steps.length)
  }, [externalStepDelta, drill.steps.length])

  // Audition a single step via Web Audio (+ optional FANTOM MIDI out)
  const playStepSound = useCallback(
    (targetStepIdx: number) => {
      const s = drill.steps[targetStepIdx]
      if (!s) return
      const beatSec = 60 / effectiveBpm
      const dur = Math.min(2.2, Math.max(0.35, s.beats * beatSec * 0.9))
      synthAudio.playChord(s.midiNotes, drill.synthPreset, dur)
      if (sendAudioToFantom && onPlayFantomNote) {
        s.midiNotes.forEach((n) => onPlayFantomNote(n, 78, Math.round(dur * 900)))
      }
    },
    [drill.steps, drill.synthPreset, effectiveBpm, onPlayFantomNote, sendAudioToFantom],
  )

  // Demo playback sequencer
  useEffect(() => {
    if (!isPlayingDemo) {
      if (demoTimerRef.current) {
        window.clearTimeout(demoTimerRef.current)
        demoTimerRef.current = null
      }
      return
    }

    let cancelled = false
    let cur = stepIdx

    const runStep = () => {
      if (cancelled) return
      setStepIdx(cur)
      playStepSound(cur)
      const s = drill.steps[cur]
      const ms = (60 / effectiveBpm) * s.beats * 1000
      demoTimerRef.current = window.setTimeout(() => {
        if (cancelled) return
        const next = cur + 1
        if (next >= drill.steps.length) {
          if (loopDemo) {
            cur = 0
            runStep()
          } else {
            setIsPlayingDemo(false)
          }
        } else {
          cur = next
          runStep()
        }
      }, ms)
    }

    runStep()
    return () => {
      cancelled = true
      if (demoTimerRef.current) window.clearTimeout(demoTimerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlayingDemo, effectiveBpm, loopDemo, drill.id])

  useEffect(() => {
    if (!externalPlayToggle) return
    setIsPlayingDemo((p) => !p)
  }, [externalPlayToggle])

  // Web MIDI Wait Mode Matching!
  const stepMatched = useMemo(() => {
    if (!step || activeMidiNotes.length === 0) return false
    if (octaveFlexible) {
      const pressedPcs = new Set(activeMidiNotes.map((n) => n % 12))
      return step.midiNotes.every((req) => pressedPcs.has(req % 12))
    }
    const pressedSet = new Set(activeMidiNotes)
    return step.midiNotes.every((req) => pressedSet.has(req))
  }, [activeMidiNotes, octaveFlexible, step])

  useEffect(() => {
    if (!waitMode || isPlayingDemo || !stepMatched) {
      if (!stepMatched) matchLockRef.current = false
      return
    }
    if (matchLockRef.current) return
    matchLockRef.current = true
    setJustMatched(true)
    setStreakCount((c) => c + 1)
    synthAudio.playSuccessChime()
    onSuccessFeedback?.('GOOD!')

    const isLast = stepIdx === drill.steps.length - 1
    if (isLast) {
      onMarkCompleted(drill.id)
    }

    const t = window.setTimeout(() => {
      setJustMatched(false)
      setStepIdx((prev) => (prev + 1) % drill.steps.length)
      matchLockRef.current = false
    }, 520)

    return () => window.clearTimeout(t)
  }, [drill.id, drill.steps.length, isPlayingDemo, onMarkCompleted, onSuccessFeedback, stepIdx, stepMatched, waitMode])

  const liveChord = useMemo(() => detectChordName(activeMidiNotes), [activeMidiNotes])

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#10141f] p-5 shadow-2xl">
      {/* Header Row */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              Interactive Practice Lab
            </span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Nailed It
              </span>
            )}
            {streakCount > 0 && (
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                Streak: {streakCount}
              </span>
            )}
          </div>
          <h3 className="mt-1.5 font-display text-xl font-bold text-white">{drill.title}</h3>
          <p className="text-sm text-slate-400">{drill.subtitle}</p>
        </div>

        {/* Speed & Wait Mode Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-xs">
            {([50, 75, 100] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedPct(sp)}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  speedPct === sp ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {sp}%
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setWaitMode((w) => !w)}
            title="Waits on each chord/note until you play it on your FANTOM 6 EX"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              waitMode
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Wait Mode {waitMode ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setOctaveFlexible((o) => !o)}
            title="Allow playing the right note/chord in any octave"
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              octaveFlexible
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-800 bg-slate-900 text-slate-500'
            }`}
          >
            Any Octave: {octaveFlexible ? 'Yes' : 'Exact'}
          </button>
        </div>
      </div>

      {/* Big Glanceable "Music Stand" Active Step Banner */}
      <div
        className={`mb-4 rounded-2xl border p-4 transition-all duration-200 sm:p-5 ${
          justMatched
            ? 'border-emerald-400 bg-emerald-500/15 shadow-lg shadow-emerald-500/20'
            : 'border-slate-700/80 bg-gradient-to-r from-slate-900 via-[#131929] to-slate-900'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-slate-400">
              <span>
                Step {stepIdx + 1} of {drill.steps.length}
              </span>
              <span>•</span>
              <span>{effectiveBpm} BPM</span>
              <span>•</span>
              <span>Hold {step.beats} beat{step.beats > 1 ? 's' : ''}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {justMatched ? 'NAILED IT!' : step.label}
              </span>
              <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-sm font-semibold text-cyan-200">
                {step.midiNotes.map(midiToNoteName).join(' • ')}
              </span>
            </div>
            {step.sublabel && <p className="mt-1.5 text-sm text-slate-300">{step.sublabel}</p>}
          </div>

          {/* Live FANTOM Playing Feedback Pill */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => playStepSound(stepIdx)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700"
              >
                <Volume2 className="h-4 w-4 text-amber-400" /> Hear This Step
              </button>
              <button
                type="button"
                onClick={() => setIsPlayingDemo((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  isPlayingDemo
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                {isPlayingDemo ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                {isPlayingDemo ? 'Stop Demo' : 'Play Full Drill'}
              </button>
              <button
                type="button"
                onClick={() => setLoopDemo((l) => !l)}
                title="Loop drill demo"
                className={`rounded-xl border p-2 transition ${
                  loopDemo
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
              >
                <Repeat className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-slate-500">You’re playing:</span>
              <span
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  liveChord
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800/80 text-slate-500'
                }`}
              >
                {liveChord || (fantomConnected ? 'Waiting for FANTOM keys…' : 'Connect FANTOM or click keys')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Step Pill Strip */}
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setStepIdx((i) => (i - 1 + drill.steps.length) % drill.steps.length)}
          className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
          title="Previous Step"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex flex-1 gap-1.5 overflow-x-auto pb-1">
          {drill.steps.map((s, idx) => {
            const active = idx === stepIdx
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setStepIdx(idx)
                  playStepSound(idx)
                }}
                className={`shrink-0 rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-white shadow-md shadow-cyan-500/10'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className="font-mono text-[10px] text-slate-500">#{idx + 1}</div>
                <div className="text-xs font-semibold">{s.label}</div>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => setStepIdx((i) => (i + 1) % drill.steps.length)}
          className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
          title="Next Step"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 61-Key Interactive Keyboard */}
      <PianoKeyboard61
        targetNotes={step.midiNotes}
        leftHandNotes={step.leftHandNotes}
        rightHandNotes={step.rightHandNotes}
        pressedNotes={activeMidiNotes}
        fingering={step.fingering}
        splitPointMidi={splitPointMidi}
        matched={justMatched}
        onKeyClick={(midi) => {
          synthAudio.playNote(midi, drill.synthPreset, 0.7)
          if (sendAudioToFantom && onPlayFantomNote) {
            onPlayFantomNote(midi, 80, 500)
          }
        }}
      />

      {/* Practice Tip Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-200/90">
        <span>
          <strong className="text-amber-300">Coach Tip:</strong> {drill.tip}
        </span>
        {!isCompleted && (
          <button
            type="button"
            onClick={() => {
              onMarkCompleted(drill.id)
              onSuccessFeedback?.('DONE!')
            }}
            className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/25"
          >
            Mark Drill Complete
          </button>
        )}
      </div>
    </div>
  )
}

export { FANTOM_COLORS }
