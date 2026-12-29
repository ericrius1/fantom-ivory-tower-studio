/**
 * Lush Web Audio API 80s Analog Poly-Synth + Drum Machine + Metronome
 * Lets the user hear every chord, melody, ostinato, and TR-REC beat directly in-browser.
 */

import type { SynthPreset } from '../types/curriculum'

class SynthAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new AC()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = 0.28
      this.masterGain.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  /** For sounds built elsewhere, so everything shares one volume. */
  output(): { ctx: AudioContext; out: AudioNode } {
    const ctx = this.ensureContext()
    return { ctx, out: this.masterGain! }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12)
  }

  playNote(midi: number, preset: SynthPreset = 'brass', durationSec = 0.65, velocity = 0.8) {
    const ctx = this.ensureContext()
    const now = ctx.currentTime
    const freq = this.midiToFreq(midi)

    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()

    let attack = 0.02
    let release = 0.28

    switch (preset) {
      case 'bass':
        osc1.type = 'sawtooth'
        osc2.type = 'square'
        osc2.detune.value = -6
        filter.frequency.setValueAtTime(1400, now)
        filter.frequency.exponentialRampToValueAtTime(280, now + Math.min(durationSec, 0.35))
        filter.Q.value = 3.5
        attack = 0.008
        release = 0.14
        break
      case 'strings':
        osc1.type = 'sawtooth'
        osc2.type = 'sawtooth'
        osc2.detune.value = 11
        filter.frequency.setValueAtTime(2400, now)
        filter.Q.value = 1.2
        attack = 0.015
        release = 0.16
        break
      case 'brass':
        osc1.type = 'sawtooth'
        osc2.type = 'sawtooth'
        osc2.detune.value = 7
        filter.frequency.setValueAtTime(600, now)
        filter.frequency.exponentialRampToValueAtTime(3400, now + 0.09)
        filter.frequency.exponentialRampToValueAtTime(1600, now + durationSec)
        filter.Q.value = 2.0
        attack = 0.03
        release = 0.35
        break
      case 'choir':
        osc1.type = 'triangle'
        osc2.type = 'sawtooth'
        osc2.detune.value = 14
        filter.frequency.setValueAtTime(1100, now)
        filter.Q.value = 1.5
        attack = 0.16
        release = 0.7
        break
      case 'bell':
        osc1.type = 'sine'
        osc2.type = 'triangle'
        osc2.frequency.setValueAtTime(freq * 2.0, now)
        filter.frequency.setValueAtTime(6000, now)
        attack = 0.005
        release = 0.85
        break
      case 'piano':
      default:
        osc1.type = 'triangle'
        osc2.type = 'sine'
        osc2.detune.value = 3
        filter.frequency.setValueAtTime(3200, now)
        filter.frequency.exponentialRampToValueAtTime(900, now + durationSec)
        attack = 0.008
        release = 0.3
        break
    }

    osc1.frequency.setValueAtTime(freq, now)
    if (preset !== 'bell') {
      osc2.frequency.setValueAtTime(freq, now)
    }

    const peak = 0.32 * velocity
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peak, now + attack)
    gain.gain.setValueAtTime(peak * 0.85, now + Math.max(attack + 0.02, durationSec * 0.75))
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + release)

    const osc2Gain = ctx.createGain()
    osc2Gain.gain.value = preset === 'bell' ? 0.35 : 0.6

    osc1.connect(filter)
    osc2.connect(osc2Gain)
    osc2Gain.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain!)

    osc1.start(now)
    osc2.start(now)
    const stopAt = now + durationSec + release + 0.05
    osc1.stop(stopAt)
    osc2.stop(stopAt)
  }

  playChord(midiNotes: number[], preset: SynthPreset = 'choir', durationSec = 1.0) {
    const vel = Math.min(0.85, 1.35 / Math.max(1, Math.sqrt(midiNotes.length)))
    midiNotes.forEach((n) => this.playNote(n, preset, durationSec, vel))
  }

  playClick(accent = false) {
    const ctx = this.ensureContext()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now)
    gain.gain.setValueAtTime(accent ? 0.35 : 0.18, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
    osc.connect(gain)
    gain.connect(this.masterGain!)
    osc.start(now)
    osc.stop(now + 0.06)
  }

  playDrum(midiDrumNote: number, accent = false) {
    const ctx = this.ensureContext()
    const now = ctx.currentTime
    const vol = accent ? 0.95 : 0.65

    if (midiDrumNote === 36) {
      // Kick
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.setValueAtTime(145, now)
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12)
      gain.gain.setValueAtTime(0.95 * vol, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
      osc.connect(gain)
      gain.connect(this.masterGain!)
      osc.start(now)
      osc.stop(now + 0.28)
    } else if (midiDrumNote === 38) {
      // 80s Gated Snare (noise + tone body)
      const bufSize = Math.floor(ctx.sampleRate * 0.22)
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1800
      const ng = ctx.createGain()
      ng.gain.setValueAtTime(0.65 * vol, now)
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.2)
      noise.connect(bp)
      bp.connect(ng)
      ng.connect(this.masterGain!)
      noise.start(now)

      const body = ctx.createOscillator()
      const bg = ctx.createGain()
      body.type = 'triangle'
      body.frequency.setValueAtTime(210, now)
      body.frequency.exponentialRampToValueAtTime(110, now + 0.08)
      bg.gain.setValueAtTime(0.5 * vol, now)
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      body.connect(bg)
      bg.connect(this.masterGain!)
      body.start(now)
      body.stop(now + 0.14)
    } else if (midiDrumNote === 42) {
      // Crisp 16th Hi-Hat
      const bufSize = Math.floor(ctx.sampleRate * 0.055)
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 7200
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.28 * vol, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
      noise.connect(hp)
      hp.connect(g)
      g.connect(this.masterGain!)
      noise.start(now)
    } else {
      // Orchestral Timpani / Tom
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(115, now)
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.35)
      gain.gain.setValueAtTime(0.8 * vol, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45)
      osc.connect(gain)
      gain.connect(this.masterGain!)
      osc.start(now)
      osc.stop(now + 0.48)
    }
  }
}

export const synthAudio = new SynthAudioEngine()
