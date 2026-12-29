import React, { useEffect, useRef, useState } from 'react'
import { Play, Square, Sparkles } from 'lucide-react'
import { synthAudio } from '../audio/synthEngine'
import { FANTOM_COLORS } from '../midi/fantomProtocol'
import type { TrRecPattern } from '../types/curriculum'

interface FantomPadGridProps {
  trRecPattern?: TrRecPattern
  onStepChase?: (stepIndex0to15: number, activeColors: number[]) => void
  onStopChase?: () => void
  onPadPress?: (padIndex0to15: number) => void
  fantomConnected?: boolean
}

const REMOTE_PAD_LABELS = [
  { num: 1, label: 'M1 Setup', color: 'amber' },
  { num: 2, label: 'M2 Ostin', color: 'cyan' },
  { num: 3, label: 'M3 Drums', color: 'rose' },
  { num: 4, label: 'M4 Bass', color: 'orange' },
  { num: 5, label: 'M5 Chord', color: 'emerald' },
  { num: 6, label: 'M6 Lead', color: 'violet' },
  { num: 7, label: 'M7 Climx', color: 'sky' },
  { num: 8, label: 'M8 Show', color: 'emerald' },
  { num: 9, label: 'Play/Stop', color: 'emerald' },
  { num: 10, label: 'Wait Mode', color: 'cyan' },
  { num: 11, label: 'Speed %', color: 'amber' },
  { num: 12, label: 'Metronome', color: 'orange' },
  { num: 13, label: 'Prev Step', color: 'sky' },
  { num: 14, label: 'Next Step', color: 'sky' },
  { num: 15, label: 'Wave LED', color: 'violet' },
  { num: 16, label: 'Resync UI', color: 'rose' },
]

const COLOR_MAP: Record<string, string> = {
  rose: 'border-rose-500/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35',
  amber: 'border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35',
  orange: 'border-orange-500/60 bg-orange-500/20 text-orange-200 hover:bg-orange-500/35',
  cyan: 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/35',
  emerald: 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/35',
  violet: 'border-violet-500/60 bg-violet-500/20 text-violet-200 hover:bg-violet-500/35',
  sky: 'border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/35',
}

export const FantomPadGrid: React.FC<FantomPadGridProps> = ({
  trRecPattern,
  onStepChase,
  onStopChase,
  onPadPress,
  fantomConnected = false,
}) => {
  const [selectedRowIdx, setSelectedRowIdx] = useState(0)
  const [rowsState, setRowsState] = useState<number[][]>(() =>
    trRecPattern ? trRecPattern.rows.map((r) => [...r.steps]) : [],
  )
  const [playing, setPlaying] = useState(false)
  const [speedPct, setSpeedPct] = useState<number>(100)
  const [currentStep, setCurrentStep] = useState<number>(-1)
  const timerRef = useRef<number | null>(null)
  const stepRef = useRef<number>(0)

  useEffect(() => {
    if (trRecPattern) {
      setRowsState(trRecPattern.rows.map((r) => [...r.steps]))
      setSelectedRowIdx(0)
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [trRecPattern])

  useEffect(() => {
    if (!playing || !trRecPattern) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setCurrentStep(-1)
      onStopChase?.()
      return
    }

    const bpm = (trRecPattern.bpm * speedPct) / 100
    const stepMs = (60 / bpm / 4) * 1000 // 16th note interval
    stepRef.current = 0

    const tick = () => {
      const s = stepRef.current // 0..15
      const stepNum = s + 1
      setCurrentStep(s)

      trRecPattern.rows.forEach((row, idx) => {
        const steps = rowsState[idx] || row.steps
        if (steps.includes(stepNum)) {
          synthAudio.playDrum(row.midiDrumNote, row.accentSteps?.includes(stepNum))
        }
      })

      if (onStepChase) {
        const selSteps = rowsState[selectedRowIdx] || []
        const padColors = Array.from({ length: 16 }, (_, i) => {
          if (i === s) return FANTOM_COLORS.GREEN
          if (selSteps.includes(i + 1)) return FANTOM_COLORS.RED
          return i % 4 === 0 ? FANTOM_COLORS.YELLOW : FANTOM_COLORS.OFF
        })
        onStepChase(s, padColors)
      }

      stepRef.current = (s + 1) % 16
    }

    tick()
    timerRef.current = window.setInterval(tick, stepMs)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [playing, speedPct, trRecPattern, rowsState, selectedRowIdx, onStepChase, onStopChase])

  const toggleStep = (rowIdx: number, stepNum: number) => {
    setRowsState((prev) =>
      prev.map((steps, i) => {
        if (i !== rowIdx) return steps
        return steps.includes(stepNum) ? steps.filter((n) => n !== stepNum) : [...steps, stepNum].sort((a, b) => a - b)
      }),
    )
    if (trRecPattern) {
      synthAudio.playDrum(trRecPattern.rows[rowIdx].midiDrumNote, true)
    }
  }

  if (trRecPattern) {
    const activeSteps = rowsState[selectedRowIdx] || []
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#10141f] p-5 shadow-xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                TR-REC 16-Step Sequencer
              </span>
              {fantomConnected && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  <Sparkles className="h-3 w-3" /> Synced to 16 FANTOM Pads
                </span>
              )}
            </div>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">{trRecPattern.title}</h3>
            <p className="text-xs text-slate-400">{trRecPattern.description}</p>
          </div>

          <div className="flex items-center gap-2">
            {[75, 100].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedPct(sp)}
                className={`rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold transition ${
                  speedPct === sp
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {sp}% ({Math.round((trRecPattern.bpm * sp) / 100)})
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                playing
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30 hover:bg-rose-400'
                  : 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400'
              }`}
            >
              {playing ? <Square className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
              {playing ? 'Stop Beat' : 'Play Beat'}
            </button>
          </div>
        </div>

        {/* Instrument Row Selector */}
        <div className="mb-4 flex flex-wrap gap-2">
          {trRecPattern.rows.map((row, idx) => (
            <button
              key={row.instrument}
              type="button"
              onClick={() => {
                setSelectedRowIdx(idx)
                synthAudio.playDrum(row.midiDrumNote, true)
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                selectedRowIdx === idx
                  ? COLOR_MAP[row.color] || COLOR_MAP.rose
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {row.instrument} ({(rowsState[idx] || []).length} hits)
            </button>
          ))}
        </div>

        {/* 4x4 Hardware FANTOM Pad Layout (Pads 1-16) */}
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
          {Array.from({ length: 16 }, (_, i) => {
            const stepNum = i + 1
            const isOn = activeSteps.includes(stepNum)
            const isBeat = i % 4 === 0
            const isNow = currentStep === i
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => toggleStep(selectedRowIdx, stepNum)}
                className={`relative flex h-16 flex-col items-center justify-center rounded-xl border-2 font-mono transition-all ${
                  isNow
                    ? 'scale-[1.03] border-emerald-300 bg-emerald-400/30 text-white led-glow-emerald'
                    : isOn
                      ? 'border-rose-400 bg-rose-500/25 text-rose-100 led-glow-rose'
                      : isBeat
                        ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-500'
                        : 'border-slate-800 bg-slate-900/80 text-slate-500 hover:border-slate-700'
                }`}
              >
                <span className="text-base font-bold">{stepNum}</span>
                <span className="text-[10px] uppercase tracking-wider opacity-75">
                  {isBeat ? `Beat ${i / 4 + 1}` : isOn ? 'HIT' : '—'}
                </span>
              </button>
            )
          })}
        </div>

        {/* Compact Full 4-Track Overview */}
        <div className="mt-4 space-y-1.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
          {trRecPattern.rows.map((row, rIdx) => (
            <div key={row.instrument} className="grid grid-cols-[120px_1fr] items-center gap-2">
              <span className="truncate font-mono text-[11px] text-slate-400">{row.instrument}</span>
              <div className="grid grid-cols-16 gap-1">
                {Array.from({ length: 16 }, (_, s) => {
                  const active = (rowsState[rIdx] || []).includes(s + 1)
                  const isNow = currentStep === s
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleStep(rIdx, s + 1)}
                      className={`h-4 rounded-sm transition ${
                        isNow && active
                          ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                          : active
                            ? 'bg-amber-400/90'
                            : isNow
                              ? 'bg-slate-600'
                              : s % 4 === 0
                                ? 'bg-slate-800'
                                : 'bg-slate-900'
                      }`}
                      title={`${row.instrument} — Step ${s + 1}`}
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // DAW CTRL Remote Co-Pilot 4x4 Pad Grid
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#10141f] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h4 className="font-display text-sm font-semibold text-white">FANTOM 16 RGB Pads — Live Co-Pilot Map</h4>
          <p className="text-[11px] text-slate-400">
            Tap any physical pad on your FANTOM 6 EX (in DAW CTRL) or click here for hands-free control.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {REMOTE_PAD_LABELS.map((p, idx) => (
          <button
            key={p.num}
            type="button"
            onClick={() => onPadPress?.(idx)}
            className={`flex h-12 flex-col items-center justify-center rounded-lg border px-1 text-center transition active:scale-95 ${
              COLOR_MAP[p.color] || COLOR_MAP.cyan
            }`}
          >
            <span className="font-mono text-[10px] opacity-70">PAD {p.num}</span>
            <span className="text-[11px] font-semibold leading-tight">{p.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
