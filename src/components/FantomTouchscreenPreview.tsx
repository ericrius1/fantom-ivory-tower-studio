import React from 'react'
import { RefreshCw, Sparkles, Monitor } from 'lucide-react'
import { CLIP_STATE } from '../midi/fantomProtocol'
import type { ScreenSnapshot } from '../midi/useFantomMidi'

interface FantomTouchscreenPreviewProps {
  snapshot: ScreenSnapshot
  connected: boolean
  dawSynced: boolean
  onSelectSceneRow: (rowIdx: number) => void
  onResync: () => void
  onRainbowWave: () => void
}

const TRACK_COLORS: Record<number, string> = {
  13: 'bg-rose-500/80 border-rose-400',
  14: 'bg-orange-500/80 border-orange-400',
  3: 'bg-amber-400/80 border-amber-300 text-slate-950',
  4: 'bg-emerald-500/80 border-emerald-400 text-slate-950',
  6: 'bg-cyan-400/80 border-cyan-300 text-slate-950',
  63: 'bg-blue-500/80 border-blue-400',
}

export const FantomTouchscreenPreview: React.FC<FantomTouchscreenPreviewProps> = ({
  snapshot,
  connected,
  dawSynced,
  onSelectSceneRow,
  onResync,
  onRainbowWave,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0d1019] p-4 shadow-xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4 text-cyan-400" />
          <h4 className="font-display text-sm font-semibold text-white">FANTOM Built-In Screen Mirror</h4>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              connected && dawSynced
                ? 'bg-emerald-500/20 text-emerald-300'
                : connected
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800 text-slate-500'
            }`}
          >
            {connected && dawSynced ? 'DAW CTRL LIVE' : connected ? 'TAP [DAW CTRL]' : 'OFFLINE'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRainbowWave}
            disabled={!connected}
            className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
          >
            <Sparkles className="h-3 w-3" /> Wave Pads
          </button>
          <button
            type="button"
            onClick={onResync}
            disabled={!connected}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
          >
            <RefreshCw className="h-3 w-3" /> Sync Screen
          </button>
        </div>
      </div>

      {/* Simulated FANTOM LCD bezel */}
      <div className="rounded-xl border-2 border-slate-700/80 bg-[#07090f] p-2.5 font-mono text-[10px]">
        {/* Top LCD Status Bar */}
        <div className="mb-2 flex items-center justify-between rounded-md bg-slate-900/90 px-2.5 py-1.5">
          <div className="flex items-center gap-2">
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-300">
              {snapshot.beatText || 'IVORY'}
            </span>
            <span className="text-slate-400">BPM</span>
            <span className="font-bold text-cyan-300">{snapshot.tempoText}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                snapshot.playLit ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-700'
              }`}
              title="Play LED"
            />
            <span
              className={`h-2 w-2 rounded-full ${
                snapshot.metronomeLit ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]' : 'bg-slate-700'
              }`}
              title="Metronome LED"
            />
          </div>
        </div>

        {/* 6 Track Headers + Scene Col Header */}
        <div className="mb-1 grid grid-cols-7 gap-1">
          {snapshot.tracks.map((t, i) => (
            <div
              key={i}
              className={`truncate rounded border px-1 py-1 text-center text-[9px] font-bold ${
                TRACK_COLORS[t.colorIndex] || 'bg-slate-700 border-slate-600 text-white'
              }`}
            >
              {t.name}
            </div>
          ))}
          <div className="rounded border border-slate-700 bg-slate-800 px-1 py-1 text-center text-[9px] font-bold text-slate-300">
            SCENE
          </div>
        </div>

        {/* 8 Rows x (6 Clip Cells + 1 Scene Button) */}
        <div className="space-y-1">
          {snapshot.scenes.map((scName, rIdx) => {
            const isActiveRow = rIdx === snapshot.activeSceneRow
            return (
              <div key={rIdx} className="grid grid-cols-7 gap-1">
                {Array.from({ length: 6 }, (_, cIdx) => {
                  const st = snapshot.grid[rIdx]?.[cIdx] ?? CLIP_STATE.EMPTY
                  let cellClass = 'bg-slate-900/70 border-slate-800/80'
                  if (st === CLIP_STATE.CLIP_PLAYING) cellClass = 'bg-emerald-500/75 border-emerald-300'
                  else if (st === CLIP_STATE.CLIP_TRIGGERED_PLAY) cellClass = 'bg-cyan-400/75 border-cyan-200 animate-pulse'
                  else if (st === CLIP_STATE.CLIP_RECORDING) cellClass = 'bg-rose-500/75 border-rose-300'
                  else if (st === CLIP_STATE.CLIP_STOPPED) cellClass = 'bg-slate-700/80 border-slate-600'
                  return <div key={cIdx} className={`h-4 rounded-sm border ${cellClass}`} />
                })}
                <button
                  type="button"
                  onClick={() => onSelectSceneRow(rIdx)}
                  className={`truncate rounded-sm border px-1 text-left text-[9px] font-bold transition ${
                    isActiveRow
                      ? 'border-amber-300 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {scName}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
