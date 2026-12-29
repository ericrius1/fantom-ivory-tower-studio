import React, { useState } from 'react'
import { Cpu, RefreshCw, Send, Sliders, Sparkles, Terminal, Volume2, X } from 'lucide-react'
import { FANTOM_PALETTE_SWATCHES } from '../midi/fantomProtocol'
import type { MidiLogEntry } from '../midi/useFantomMidi'

interface HardwareLabModalProps {
  open: boolean
  onClose: () => void
  connected: boolean
  sysexGranted: boolean
  dawSynced: boolean
  portsFound: { mainIn?: string; mainOut?: string; dawIn?: string; dawOut?: string }
  midiLog: MidiLogEntry[]
  sendAudioToFantom: boolean
  onToggleSendAudioToFantom: () => void
  onConnect: () => void
  onReconnectDaw: () => void
  onSendBeatText: (text: string) => void
  onSendTempo: (bpm: number) => void
  onPaintPad: (padIdx: number, colorCode: number) => void
  onPaintAllPads: (colorCode: number) => void
  onRainbowWave: () => void
  onSendCutoff: (zoneCh: number, val: number) => void
  onSendResonance: (zoneCh: number, val: number) => void
  onClearLog: () => void
}

export const HardwareLabModal: React.FC<HardwareLabModalProps> = ({
  open,
  onClose,
  connected,
  sysexGranted,
  dawSynced,
  portsFound,
  midiLog,
  sendAudioToFantom,
  onToggleSendAudioToFantom,
  onConnect,
  onReconnectDaw,
  onSendBeatText,
  onSendTempo,
  onPaintPad,
  onPaintAllPads,
  onRainbowWave,
  onSendCutoff,
  onSendResonance,
  onClearLog,
}) => {
  const [customText, setCustomText] = useState('IVORY!')
  const [customBpm, setCustomBpm] = useState('123')
  const [selectedColor, setSelectedColor] = useState<number>(4) // Green
  const [padColors, setPadColors] = useState<number[]>(() => Array(16).fill(4))
  const [zoneCh, setZoneCh] = useState<number>(0) // Zone 1
  const [cutoff, setCutoff] = useState<number>(92)
  const [resonance, setResonance] = useState<number>(36)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0d111a] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">FANTOM 6 EX Mastermind Lab</h2>
              <p className="text-xs text-slate-400">
                Directly control your FANTOM’s built-in color touchscreen, 16 RGB pads, and live synth filter CCs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-2">
          {/* Left column: Controls */}
          <div className="space-y-5">
            {/* Connection & Port Status */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
                  USB MIDI Hardware Ports
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onConnect}
                    className="rounded-lg bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    {connected ? 'Rescan Ports' : 'Connect Web MIDI'}
                  </button>
                  <button
                    type="button"
                    onClick={onReconnectDaw}
                    disabled={!connected}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Re-Handshake
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="rounded-lg bg-slate-950/70 p-2">
                  <div className="text-slate-500">MAIN IN / OUT</div>
                  <div className={portsFound.mainIn ? 'text-emerald-300' : 'text-rose-400'}>
                    {portsFound.mainIn || 'Not found'}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 p-2">
                  <div className="text-slate-500">DAW CTRL IN / OUT</div>
                  <div className={portsFound.dawOut ? 'text-emerald-300' : 'text-rose-400'}>
                    {portsFound.dawOut || 'Not found'}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 font-mono text-[10px]">
                <span className={`rounded px-2 py-0.5 ${sysexGranted ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  SysEx: {sysexGranted ? 'GRANTED' : 'REQUIRED'}
                </span>
                <span className={`rounded px-2 py-0.5 ${dawSynced ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-400'}`}>
                  DAW CTRL Handshake: {dawSynced ? 'VERIFIED' : 'Tap [DAW CTRL] on FANTOM'}
                </span>
              </div>
            </div>

            {/* Push Custom Text to FANTOM Built-In Screen */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                1. Push Custom Text to FANTOM Screen Top Bar
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="6 chars"
                  className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-white uppercase focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => onSendBeatText(customText)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" /> Send Text
                </button>
                <input
                  type="number"
                  value={customBpm}
                  onChange={(e) => setCustomBpm(e.target.value)}
                  className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => onSendTempo(Number(customBpm) || 123)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  Set BPM
                </button>
              </div>
            </div>

            {/* 16 RGB Pad Live Color Painter */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  2. Live 16 RGB Pad Painter (Ch 10, Notes 60–75)
                </h3>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={onRainbowWave}
                    className="inline-flex items-center gap-1 rounded-md bg-violet-500/25 px-2 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/35 disabled:opacity-40"
                  >
                    <Sparkles className="h-3 w-3" /> Wave
                  </button>
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() => {
                      setPadColors(Array(16).fill(selectedColor))
                      onPaintAllPads(selectedColor)
                    }}
                    className="rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                  >
                    Fill All
                  </button>
                </div>
              </div>

              {/* Palette */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {FANTOM_PALETTE_SWATCHES.map((sw) => (
                  <button
                    key={sw.code}
                    type="button"
                    onClick={() => setSelectedColor(sw.code)}
                    className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-mono ${
                      selectedColor === sw.code
                        ? 'border-white bg-slate-800 text-white'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sw.css }} />
                    {sw.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {padColors.map((col, idx) => {
                  const swatch = FANTOM_PALETTE_SWATCHES.find((s) => s.code === col)
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!connected}
                      onClick={() => {
                        const next = [...padColors]
                        next[idx] = selectedColor
                        setPadColors(next)
                        onPaintPad(idx, selectedColor)
                      }}
                      style={{ borderColor: swatch?.css || '#334155' }}
                      className="flex h-10 items-center justify-center rounded-lg border-2 bg-slate-950 font-mono text-xs font-bold text-slate-200 transition hover:brightness-125 disabled:opacity-40"
                    >
                      P{idx + 1}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Live Synth Engine Control (Main Port CCs & Hardware Audition) */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <Sliders className="h-3.5 w-3.5 text-amber-400" /> 3. Live Synth Engine Filter & Audition
                </h3>
                <select
                  value={zoneCh}
                  onChange={(e) => setZoneCh(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200"
                >
                  {[0, 1, 2, 3, 4, 5].map((z) => (
                    <option key={z} value={z}>
                      Zone {z + 1} (Ch {z + 1})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between font-mono text-xs text-slate-400">
                    <span>Filter Cutoff (CC 74)</span>
                    <span className="text-amber-300">{cutoff}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={127}
                    value={cutoff}
                    disabled={!connected}
                    onChange={(e) => {
                      const v = Number(e.target.value)
                      setCutoff(v)
                      onSendCutoff(zoneCh, v)
                    }}
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between font-mono text-xs text-slate-400">
                    <span>Filter Resonance (CC 71)</span>
                    <span className="text-cyan-300">{resonance}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={127}
                    value={resonance}
                    disabled={!connected}
                    onChange={(e) => {
                      const v = Number(e.target.value)
                      setResonance(v)
                      onSendResonance(zoneCh, v)
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                  <span className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-emerald-400" />
                    Also play Drill Preview notes on FANTOM speakers (Zone 1)
                  </span>
                  <input
                    type="checkbox"
                    checked={sendAudioToFantom}
                    onChange={onToggleSendAudioToFantom}
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right column: Live MIDI / SysEx Monitor */}
          <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/90 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Terminal className="h-4 w-4 text-emerald-400" /> Live Bidirectional MIDI Monitor
              </div>
              <button
                type="button"
                onClick={onClearLog}
                className="text-xs text-slate-500 hover:text-slate-300"
              >
                Clear
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 font-mono text-[11px]" style={{ maxHeight: 480 }}>
              {midiLog.length === 0 ? (
                <div className="py-12 text-center text-slate-600">
                  Connect your FANTOM 6 EX, then tap keys, pads, or the DAW CTRL touchscreen to see live frames here.
                </div>
              ) : (
                midiLog.map((entry) => (
                  <div key={entry.id} className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            entry.direction === 'IN'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-cyan-500/20 text-cyan-300'
                          }`}
                        >
                          {entry.direction}
                        </span>
                        <span className="text-amber-300">{entry.port}</span>
                        <span className="text-slate-200">{entry.summary}</span>
                      </span>
                      <span className="text-[10px] text-slate-600">{entry.time}</span>
                    </div>
                    {entry.hex && <div className="mt-1 truncate text-[10px] text-slate-500">{entry.hex}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
