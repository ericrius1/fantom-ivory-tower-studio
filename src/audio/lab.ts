import { synthAudio } from './synthEngine'

/** A small subtractive synth for the "Dive deeper" figures. Every dial runs 0 to 1. */
export interface Patch {
  wave: 'sine' | 'triangle' | 'sawtooth' | 'square'
  detune: number
  cutoff: number
  res: number
  /** How far the envelope opens the filter on each note. */
  sweep: number
  a: number
  d: number
  s: number
  r: number
  rate: number
  depth: number
  room: number
  tail: number
}

export type Dial = Exclude<keyof Patch, 'wave'>

export const BASIC: Patch = {
  wave: 'sawtooth',
  detune: 0,
  cutoff: 0.8,
  res: 0,
  sweep: 0,
  a: 0,
  d: 0.4,
  s: 1,
  r: 0.2,
  rate: 0.6,
  depth: 0,
  room: 0,
  tail: 0.4,
}

const curve = (lo: number, hi: number) => (x: number) => lo * (hi / lo) ** x

export const attackSec = curve(0.004, 2.5)
export const decaySec = curve(0.03, 3)
export const releaseSec = curve(0.03, 4)
export const cutoffHz = curve(80, 14000)
export const vibratoHz = curve(0.5, 12)
export const tailSec = curve(0.3, 8)
export const detuneCents = (x: number) => x * 40
export const vibratoCents = (x: number) => x * 70
export const resonanceDb = (x: number) => x * 22
export const sweepOctaves = (x: number) => x * 5

function roomImpulse(ctx: AudioContext, seconds: number) {
  const n = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch)
    // Down by 60 dB at the end, which is how reverb time is measured.
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * 10 ** ((-3 * i) / n)
  }
  return buf
}

export interface Voice {
  update(p: Patch): void
  release(): void
}

export function startVoice(first: Patch, notes: number[]): Voice {
  const { ctx, out } = synthAudio.output()
  const t0 = ctx.currentTime + 0.005
  let p = first

  const amp = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoffHz(p.cutoff)
  filter.Q.value = resonanceDb(p.res)
  filter.connect(amp)
  amp.connect(out)

  let send: GainNode | null = null
  if (p.room > 0) {
    const room = ctx.createConvolver()
    room.buffer = roomImpulse(ctx, tailSec(p.tail))
    send = ctx.createGain()
    send.gain.value = p.room * 1.4
    amp.connect(send)
    send.connect(room)
    room.connect(out)
  }

  const lfo = ctx.createOscillator()
  const lfoDepth = ctx.createGain()
  lfo.frequency.value = vibratoHz(p.rate)
  lfoDepth.gain.value = vibratoCents(p.depth)
  lfo.connect(lfoDepth)
  lfo.start(t0)

  // Squares and saws sound far louder than sines at the same level.
  const level = (p.wave === 'sine' || p.wave === 'triangle' ? 0.5 : 0.24) / Math.sqrt(notes.length)
  const pairs = notes.map((n) =>
    [-0.5, 0.5].map((side) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = p.wave
      osc.frequency.value = 440 * 2 ** ((n - 69) / 12)
      osc.detune.value = side * detuneCents(p.detune)
      g.gain.value = level
      lfoDepth.connect(osc.detune)
      osc.connect(g)
      g.connect(filter)
      osc.start(t0)
      return { osc, side }
    }),
  )
  const oscs = pairs.flat()

  // One envelope shape drives both the volume and, if asked, the filter.
  const shape = (param: AudioParam, peak: number) => {
    param.setValueAtTime(0, t0)
    param.linearRampToValueAtTime(peak, t0 + attackSec(p.a))
    param.setTargetAtTime(peak * p.s, t0 + attackSec(p.a), decaySec(p.d) / 3)
  }
  shape(amp.gain, 1)
  if (p.sweep > 0) shape(filter.detune, sweepOctaves(p.sweep) * 1200)

  let ended = false
  return {
    update(next) {
      p = next
      const now = ctx.currentTime
      filter.frequency.setTargetAtTime(cutoffHz(p.cutoff), now, 0.02)
      filter.Q.setTargetAtTime(resonanceDb(p.res), now, 0.02)
      lfo.frequency.setTargetAtTime(vibratoHz(p.rate), now, 0.02)
      lfoDepth.gain.setTargetAtTime(vibratoCents(p.depth), now, 0.02)
      send?.gain.setTargetAtTime(p.room * 1.4, now, 0.02)
      for (const { osc, side } of oscs) {
        osc.type = p.wave
        osc.detune.setTargetAtTime(side * detuneCents(p.detune), now, 0.02)
      }
    },
    release() {
      if (ended) return
      ended = true
      const now = Math.max(ctx.currentTime, t0)
      const sec = releaseSec(p.r)
      for (const param of [amp.gain, ...(p.sweep > 0 ? [filter.detune] : [])]) {
        const at = param.value
        param.cancelScheduledValues(now)
        param.setValueAtTime(at, now)
        param.setTargetAtTime(0, now, sec / 4)
      }
      const stop = now + sec * 2 + 0.05
      for (const { osc } of oscs) osc.stop(stop)
      lfo.stop(stop)
      window.setTimeout(() => {
        amp.disconnect()
        send?.disconnect()
      }, (stop - now) * 1000 + 100)
    },
  }
}
