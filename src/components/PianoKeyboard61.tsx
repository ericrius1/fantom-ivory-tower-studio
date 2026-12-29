import React, { useMemo } from 'react'
import { midiToNoteName } from '../data/curriculum'

interface PianoKeyboard61Props {
  targetNotes: number[]
  leftHandNotes?: number[]
  rightHandNotes?: number[]
  pressedNotes: number[]
  fingering?: Record<number, string>
  splitPointMidi?: number
  onKeyClick?: (midi: number) => void
  compact?: boolean
  matched?: boolean
}

const START_MIDI = 36 // C2 (exact bottom key of Roland FANTOM 6 EX!)
const END_MIDI = 96 // C7 (exact top key of Roland FANTOM 6 EX — 61 keys!)

function isBlackKey(midi: number): boolean {
  const pc = midi % 12
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10
}

export const PianoKeyboard61: React.FC<PianoKeyboard61Props> = ({
  targetNotes,
  leftHandNotes = [],
  rightHandNotes = [],
  pressedNotes,
  fingering = {},
  splitPointMidi,
  onKeyClick,
  compact = false,
  matched = false,
}) => {
  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: { midi: number; index: number }[] = []
    const blacks: { midi: number; afterWhiteIndex: number }[] = []
    let wIdx = 0
    for (let m = START_MIDI; m <= END_MIDI; m++) {
      if (isBlackKey(m)) {
        blacks.push({ midi: m, afterWhiteIndex: wIdx - 1 })
      } else {
        whites.push({ midi: m, index: wIdx })
        wIdx++
      }
    }
    return { whiteKeys: whites, blackKeys: blacks }
  }, [])

  const targetSet = useMemo(() => new Set(targetNotes), [targetNotes])
  const lhSet = useMemo(() => new Set(leftHandNotes), [leftHandNotes])
  const rhSet = useMemo(() => new Set(rightHandNotes), [rightHandNotes])
  const pressedSet = useMemo(() => new Set(pressedNotes), [pressedNotes])

  const totalWhites = whiteKeys.length // 36 white keys across C2..C7
  const splitWhiteIdx = useMemo(() => {
    if (!splitPointMidi) return null
    const found = whiteKeys.find((w) => w.midi >= splitPointMidi)
    return found ? found.index : null
  }, [splitPointMidi, whiteKeys])

  const keyHeight = compact ? 'h-32' : 'h-40 sm:h-44'
  const blackHeight = compact ? 'h-20' : 'h-24 sm:h-28'

  return (
    <div className="w-full select-none">
      {/* Legend & Range Bar */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
            FANTOM 6 EX • 61 Keys (C2 – C7)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
            Left Hand
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
            Right Hand
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            Live FANTOM Key
          </span>
        </div>
        {splitPointMidi && (
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
            Split Point: {midiToNoteName(splitPointMidi)} (LH Bass | RH Chords/Lead)
          </span>
        )}
      </div>

      {/* Keyboard chassis */}
      <div className="overflow-x-auto pb-2">
        <div
          className={`relative min-w-[780px] rounded-xl border border-slate-800 bg-[#0d1018] p-2.5 shadow-2xl transition-all duration-200 ${
            matched ? 'ring-2 ring-emerald-400/80 shadow-emerald-500/20' : ''
          }`}
        >
          {/* Red Roland felt strip above keys */}
          <div className="mb-1 h-1.5 w-full rounded-t-sm bg-gradient-to-r from-rose-900 via-rose-600 to-rose-900 opacity-85" />

          <div className={`relative w-full ${keyHeight}`}>
            {/* Optional Split Point Indicator */}
            {splitWhiteIdx !== null && (
              <div
                className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-amber-400/90 shadow-[0_0_10px_#fbbf24]"
                style={{ left: `${(splitWhiteIdx / totalWhites) * 100}%` }}
              >
                <div className="absolute -top-5 -translate-x-1/2 rounded bg-amber-500 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-950">
                  SPLIT
                </div>
              </div>
            )}

            {/* White Keys */}
            <div className="flex h-full w-full gap-[1px]">
              {whiteKeys.map(({ midi }) => {
                const isTarget = targetSet.has(midi)
                const isLH = lhSet.has(midi)
                const isRH = rhSet.has(midi) || (isTarget && !isLH)
                const isPressed = pressedSet.has(midi)
                const isHit = isPressed && isTarget
                const isC = midi % 12 === 0
                const isMiddleC = midi === 60
                const finger = fingering[midi]

                let bgClass = 'bg-gradient-to-b from-slate-100 to-slate-200 hover:from-white hover:to-slate-100 text-slate-700'
                if (isHit) {
                  bgClass = 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-slate-950 shadow-[inset_0_0_16px_rgba(16,185,129,0.8)]'
                } else if (isPressed) {
                  bgClass = 'bg-gradient-to-b from-indigo-300 to-indigo-400 text-slate-950'
                } else if (isLH) {
                  bgClass = 'bg-gradient-to-b from-amber-200 via-amber-300 to-amber-400 text-slate-950 shadow-[inset_0_-4px_12px_rgba(245,158,11,0.5)]'
                } else if (isRH) {
                  bgClass = 'bg-gradient-to-b from-cyan-200 via-cyan-300 to-cyan-400 text-slate-950 shadow-[inset_0_-4px_12px_rgba(6,182,212,0.5)]'
                }

                return (
                  <button
                    key={midi}
                    type="button"
                    onClick={() => onKeyClick?.(midi)}
                    title={midiToNoteName(midi)}
                    className={`relative flex flex-1 flex-col items-center justify-end rounded-b-md border border-slate-400/50 pb-1.5 transition-all duration-75 active:translate-y-0.5 ${bgClass}`}
                  >
                    {isMiddleC && !isTarget && !isPressed && (
                      <span className="mb-1 h-1.5 w-1.5 rounded-full bg-amber-500/80" title="Middle C (C4)" />
                    )}
                    {finger && (
                      <span className="mb-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-950/85 font-mono text-[11px] font-bold text-white shadow">
                        {finger}
                      </span>
                    )}
                    {(isTarget || isPressed || isC) && (
                      <span
                        className={`font-mono text-[10px] leading-none ${
                          isTarget || isPressed ? 'font-bold text-slate-950' : 'text-slate-500'
                        }`}
                      >
                        {midiToNoteName(midi)}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Black Keys */}
            {blackKeys.map(({ midi, afterWhiteIndex }) => {
              const isTarget = targetSet.has(midi)
              const isLH = lhSet.has(midi)
              const isRH = rhSet.has(midi) || (isTarget && !isLH)
              const isPressed = pressedSet.has(midi)
              const isHit = isPressed && isTarget
              const finger = fingering[midi]

              const leftPct = ((afterWhiteIndex + 0.66) / totalWhites) * 100
              const widthPct = (0.68 / totalWhites) * 100

              let bgClass = 'bg-gradient-to-b from-slate-800 via-slate-900 to-black border-slate-700/80 text-slate-300 hover:from-slate-700'
              if (isHit) {
                bgClass = 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-emerald-200 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.9)]'
              } else if (isPressed) {
                bgClass = 'bg-gradient-to-b from-indigo-400 to-indigo-600 border-indigo-200 text-white'
              } else if (isLH) {
                bgClass = 'bg-gradient-to-b from-amber-400 to-amber-600 border-amber-200 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.75)]'
              } else if (isRH) {
                bgClass = 'bg-gradient-to-b from-cyan-400 to-cyan-600 border-cyan-200 text-slate-950 shadow-[0_0_12px_rgba(6,182,212,0.75)]'
              }

              return (
                <button
                  key={midi}
                  type="button"
                  onClick={() => onKeyClick?.(midi)}
                  title={midiToNoteName(midi)}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 z-20 flex ${blackHeight} flex-col items-center justify-end rounded-b-md border pb-1.5 shadow-lg transition-all duration-75 active:translate-y-0.5 ${bgClass}`}
                >
                  {finger && (
                    <span className="mb-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-950/90 font-mono text-[10px] font-bold text-white">
                      {finger}
                    </span>
                  )}
                  {(isTarget || isPressed) && (
                    <span className="font-mono text-[9px] font-bold leading-none">
                      {midiToNoteName(midi).replace(/\d/, '')}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
