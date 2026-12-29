import { type ReactNode, useEffect, useRef, useState } from 'react'
import { startClock } from '../audio/clock'
import {
  attackSec,
  BASIC,
  cutoffHz,
  decaySec,
  detuneCents,
  type Dial,
  type Patch,
  releaseSec,
  resonanceDb,
  startVoice,
  sweepOctaves,
  tailSec,
  vibratoCents,
  vibratoHz,
  type Voice,
} from '../audio/lab'
import { synthAudio } from '../audio/synthEngine'
import type { Figure, KeysFigure, RhythmFigure, SoundFigure } from '../data/dives'
import { isBlack, noteName } from '../data/curriculum'
import type { useFantomMidi } from '../midi/useFantomMidi'
import { Icon, Music } from './Text'

const line = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

function Options({ items, at, onPick }: { items: { label: string }[]; at: number; onPick: (i: number) => void }) {
  return (
    <>
      {items.map((x, i) => (
        <button key={x.label} type="button" className="btn small" aria-pressed={i === at} onClick={() => onPick(i)}>
          <span>
            <Music>{x.label}</Music>
          </span>
        </button>
      ))}
    </>
  )
}

/* ---------- sound ---------- */

const secs = (x: number) => (x < 0.1 ? `${Math.round(x * 1000)} ms` : `${x.toFixed(x < 1 ? 2 : 1)} s`)
const hz = (x: number) => (x < 1000 ? `${Math.round(x)} Hz` : `${(x / 1000).toFixed(1)} kHz`)
const percent = (x: number) => `${Math.round(x * 100)}%`

const DIALS: Record<Dial, { name: string; read: (x: number) => string }> = {
  a: { name: 'Attack', read: (x) => secs(attackSec(x)) },
  d: { name: 'Decay', read: (x) => secs(decaySec(x)) },
  s: { name: 'Sustain', read: percent },
  r: { name: 'Release', read: (x) => secs(releaseSec(x)) },
  cutoff: { name: 'Cutoff', read: (x) => hz(cutoffHz(x)) },
  res: { name: 'Resonance', read: percent },
  sweep: { name: 'Envelope to filter', read: (x) => `${sweepOctaves(x).toFixed(1)} octaves` },
  detune: { name: 'Detune', read: (x) => `${Math.round(detuneCents(x))} cents` },
  rate: { name: 'Speed', read: (x) => `${vibratoHz(x).toFixed(1)} a second` },
  depth: { name: 'Vibrato', read: (x) => `${Math.round(vibratoCents(x))} cents` },
  room: { name: 'Reverb amount', read: percent },
  tail: { name: 'Reverb time', read: (x) => secs(tailSec(x)) },
}

const HELD_FOR = 180

/** The amp envelope, with a dot that rides it while the key is down. */
function EnvelopePlot({ patch: p, down }: { patch: Patch; down: number | null }) {
  const dot = useRef<SVGCircleElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const y = (v: number) => 150 - v * 125
  const xa = 10 + 8 + p.a * 100
  const xd = xa + 12 + p.d * 90
  const xs = xd + HELD_FOR
  const xr = xs + 8 + p.r * 110
  const fall = (from: number, to: number, x0: number, x1: number): [number, number][] =>
    Array.from({ length: 21 }, (_, i) => {
      const k = i / 20
      const e = (Math.exp(-4 * k) - Math.exp(-4)) / (1 - Math.exp(-4))
      return [x0 + (x1 - x0) * k, y(to + (from - to) * e)]
    })
  const path: [number, number][] = [[10, y(0)], [xa, y(1)], ...fall(1, p.s, xa, xd), [xs, y(p.s)], ...fall(p.s, 0, xs, xr)]

  useEffect(() => {
    let frame = 0
    const start = performance.now()
    const from = last.current ?? { x: 10, y: y(0) }
    const run = () => {
      const t = (performance.now() - start) / 1000
      let at: [number, number]
      if (down !== null) {
        const A = attackSec(p.a)
        const D = decaySec(p.d)
        if (t < A) at = [10 + (xa - 10) * (t / A), y(t / A)]
        else if (t < A + D) {
          const k = (t - A) / D
          at = [xa + (xd - xa) * k, y(p.s + (1 - p.s) * Math.exp(-4 * k))]
        } else at = [Math.min(xs, xd + (t - A - D) * 80), y(p.s)]
      } else {
        const k = Math.min(1, t / releaseSec(p.r))
        const level = (150 - from.y) / 125
        at = [xs + (xr - xs) * k, y(level * Math.exp(-4 * k))]
      }
      last.current = { x: at[0], y: at[1] }
      dot.current?.setAttribute('cx', String(at[0]))
      dot.current?.setAttribute('cy', String(at[1]))
      if (down !== null || t < releaseSec(p.r)) frame = requestAnimationFrame(run)
      else last.current = null
    }
    if (down !== null) last.current = null
    if (down !== null || last.current) run()
    return () => cancelAnimationFrame(frame)
    // The dot follows the press it started with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [down])

  const mark = (x0: number, x1: number, text: string) => (
    <text x={(x0 + x1) / 2} y="190" textAnchor="middle">
      {text}
    </text>
  )
  return (
    <svg viewBox="0 0 520 200" className="plot" role="img" aria-label="Volume over time: attack, decay, sustain, release">
      <path className="area" d={`${line(path)}Z`} />
      <path className="curve" d={line(path)} />
      {[xa, xd, xs].map((x, i) => (
        <path key={i} className="rule" d={`M${x} 18V160`} />
      ))}
      <path className="key-down" d={`M10 164H${xs}`} />
      {mark(10, xa, 'A')}
      {mark(xa, xd, 'D')}
      {mark(xd, xs, 'S')}
      {mark(xs, xr, 'R')}
      <circle ref={dot} r="8" cx="10" cy="150" className="dot" />
    </svg>
  )
}

const HARMONICS = Array.from({ length: 40 }, (_, i) => i + 1)
const strength = (wave: Patch['wave'], n: number) =>
  wave === 'sine' ? (n === 1 ? 1 : 0) : wave === 'sawtooth' ? 1 / n : n % 2 === 0 ? 0 : wave === 'square' ? 1 / n : 1 / (n * n)

/** Harmonics of low C, with the filter drawn over them. Louder is higher. */
function FilterPlot({ patch: p }: { patch: Patch }) {
  const base = 130.8
  const x = (f: number) => 14 + (Math.log2(f / 80) / Math.log2(14000 / 80)) * 492
  const y = (gain: number) => 170 - Math.max(0, Math.min(1, (20 * Math.log10(Math.max(gain, 1e-4)) + 42) / 66)) * 150
  const fc = cutoffHz(p.cutoff)
  const q = 10 ** (resonanceDb(p.res) / 20)
  const pass = (f: number) => {
    const w = f / fc
    return 1 / Math.sqrt((1 - w * w) ** 2 + (w / q) ** 2)
  }
  const pts = Array.from({ length: 160 }, (_, i): [number, number] => {
    const f = 80 * (14000 / 80) ** (i / 159)
    return [x(f), y(pass(f))]
  })
  return (
    <svg viewBox="0 0 520 200" className="plot" role="img" aria-label="Which harmonics the filter lets through">
      {HARMONICS.map((n) => {
        const s = strength(p.wave, n)
        if (!s) return null
        const before = y(s)
        const after = y(s * pass(base * n))
        return (
          <g key={n}>
            <path className="bar-ghost" d={`M${x(base * n)} 170V${before}`} />
            <path className="bar-on" d={`M${x(base * n)} 170V${after}`} />
          </g>
        )
      })}
      <path className="curve" d={line(pts)} />
      <text x="14" y="193">Low</text>
      <text x="506" y="193" textAnchor="end">High</text>
    </svg>
  )
}

function WavePlot({ patch: p }: { patch: Patch }) {
  const at = (t: number) => {
    const k = t - Math.floor(t)
    if (p.wave === 'sine') return Math.sin(2 * Math.PI * k)
    if (p.wave === 'square') return k < 0.5 ? 0.85 : -0.85
    if (p.wave === 'sawtooth') return 1 - 2 * k
    return k < 0.25 ? 4 * k : k < 0.75 ? 2 - 4 * k : 4 * k - 4
  }
  const pts = Array.from({ length: 401 }, (_, i): [number, number] => [14 + i * 0.6, 88 - at((i / 400) * 2.5) * 62])
  return (
    <svg viewBox="0 0 520 200" className="plot" role="img" aria-label={`A ${p.wave} wave and its harmonics`}>
      <path className="rule" d="M14 88H254" />
      <path className="curve" d={line(pts)} />
      <text x="14" y="193">The wave</text>
      {HARMONICS.slice(0, 16).map((n) => {
        const s = strength(p.wave, n)
        return <path key={n} className="bar-on" d={`M${284 + n * 13.5} 160V${160 - Math.max(s * 135, s ? 3 : 0.5)}`} />
      })}
      <text x="290" y="193">Its harmonics</text>
    </svg>
  )
}

/** Two copies slightly out of tune drift in and out of step. */
function DetunePlot({ patch: p }: { patch: Patch }) {
  const beats = 220 * (2 ** (detuneCents(p.detune) / 1200) - 1)
  const pts = Array.from({ length: 700 }, (_, i): [number, number] => {
    const t = i / 700
    return [14 + t * 492, 88 - Math.sin(2 * Math.PI * 46 * t) * Math.cos(Math.PI * beats * t) * 66]
  })
  return (
    <svg viewBox="0 0 520 200" className="plot" role="img" aria-label="Two oscillators drifting in and out of step">
      <path className="curve thin" d={line(pts)} />
      <text x="14" y="193">{beats < 0.05 ? 'In tune: no movement' : `Swells ${beats.toFixed(1)} times a second`}</text>
      <text x="506" y="193" textAnchor="end">1 second</text>
    </svg>
  )
}

function VibratoPlot({ patch: p }: { patch: Patch }) {
  const pts = Array.from({ length: 400 }, (_, i): [number, number] => {
    const t = (i / 400) * 2
    return [14 + (i / 400) * 492, 88 - Math.sin(2 * Math.PI * vibratoHz(p.rate) * t) * p.depth * 64]
  })
  return (
    <svg viewBox="0 0 520 200" className="plot" role="img" aria-label="Pitch over two seconds">
      <path className="rule" d="M14 88H506" />
      <path className="curve" d={line(pts)} />
      <text x="14" y="193">Pitch</text>
      <text x="506" y="193" textAnchor="end">2 seconds</text>
    </svg>
  )
}

function RoomPlot({ patch: p }: { patch: Patch }) {
  const tail = tailSec(p.tail)
  const x = (t: number) => 30 + (t / 8) * 476
  const pts = Array.from({ length: 80 }, (_, i): [number, number] => {
    const t = (i / 79) * tail
    return [x(t), 160 - Math.sqrt(p.room) * 105 * (1 - t / tail)]
  })
  return (
    <svg viewBox="0 0 520 200" className="plot" role="img" aria-label="The note, then the room fading">
      {p.room > 0 && <path className="area" d={`${line([[x(0), 160], ...pts])}Z`} />}
      {p.room > 0 && <path className="curve" d={line(pts)} />}
      <path className="hit" d="M22 160V24" />
      <path className="rule" d="M14 160H506" />
      <text x="14" y="193">Note</text>
      <text x="506" y="193" textAnchor="end">8 seconds</text>
    </svg>
  )
}

const PLOTS = { envelope: EnvelopePlot, filter: FilterPlot, wave: WavePlot, detune: DetunePlot, vibrato: VibratoPlot, room: RoomPlot }

function Sound({ fig }: { fig: SoundFigure }) {
  const [at, setAt] = useState(0)
  const [patch, setPatch] = useState<Patch>({ ...BASIC, ...fig.presets[0].patch })
  const [down, setDown] = useState<number | null>(null)
  const voice = useRef<Voice | null>(null)
  const timer = useRef(0)
  // Sounds that sit still are easier to shape while they ring, so the button latches.
  const latch = fig.show !== 'envelope' && fig.show !== 'room'

  const press = (p: Patch) => {
    window.clearTimeout(timer.current)
    voice.current?.release()
    voice.current = startVoice(p, fig.notes)
    setDown(performance.now())
  }
  const lift = () => {
    window.clearTimeout(timer.current)
    voice.current?.release()
    voice.current = null
    setDown(null)
  }
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      voice.current?.release()
    },
    [],
  )

  const change = (next: Patch) => {
    setPatch(next)
    voice.current?.update(next)
  }
  const pick = (i: number) => {
    const next = { ...BASIC, ...fig.presets[i].patch }
    setAt(i)
    setPatch(next)
    press(next)
    // Long attacks need a longer press to be heard at all.
    timer.current = window.setTimeout(lift, Math.max(900, attackSec(next.a) * 1000 + 500))
  }

  const Plot: (props: { patch: Patch; down: number | null }) => ReactNode = PLOTS[fig.show]
  const caption = fig.presets[at].caption
  // A few dials belong right under the picture they change. A whole synth's worth would push the examples off the page.
  const few = fig.dials.length <= 4
  const dials = (
    <div className="dials">
      {fig.dials.map((k) => (
        <label key={k}>
          <span>
            {DIALS[k].name} <output>{DIALS[k].read(patch[k])}</output>
          </span>
          <input type="range" min="0" max="1" step="0.01" value={patch[k]} onChange={(e) => change({ ...patch, [k]: Number(e.target.value) })} />
        </label>
      ))}
    </div>
  )
  return (
    <figure className="figure">
      <Plot patch={patch} down={down} />
      {few && dials}
      <div className="options">
        <button
          type="button"
          className="btn small hold"
          aria-pressed={down !== null}
          onPointerDown={(e) => {
            if (latch) return
            e.currentTarget.setPointerCapture(e.pointerId)
            press(patch)
          }}
          onPointerUp={() => !latch && lift()}
          onPointerCancel={() => !latch && lift()}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (latch || e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return
            e.preventDefault()
            press(patch)
          }}
          onKeyUp={(e) => !latch && (e.key === ' ' || e.key === 'Enter') && lift()}
          onClick={() => latch && (voice.current ? lift() : press(patch))}
        >
          <Icon name={latch && down !== null ? 'stop' : 'play'} />
          {latch ? (down !== null ? 'Stop' : 'Play a note') : 'Press and hold'}
        </button>
        <Options items={fig.presets} at={at} onPick={pick} />
      </div>
      {caption && (
        <figcaption>
          <Music>{caption}</Music>
        </figcaption>
      )}
      {!few && dials}
    </figure>
  )
}

/* ---------- notes ---------- */

function Keys({ fig }: { fig: KeysFigure }) {
  const [at, setAt] = useState(0)
  const [chord, setChord] = useState<number | null>(null)
  const stop = useRef(() => {})
  useEffect(() => () => stop.current(), [])

  const option = fig.options[at]
  const all = fig.options.flatMap((o) => o.chords.flatMap((c) => c.notes))
  let lo = Math.floor(Math.min(...all) / 12) * 12
  const hi = Math.max(lo + 23, Math.ceil((Math.max(...all) + 1) / 12) * 12 - 1)
  if (hi - lo < 23) lo -= 12

  const play = (i: number) => {
    stop.current()
    setAt(i)
    // The last example may have been further along than this one is long.
    setChord(null)
    const { chords } = fig.options[i]
    let n = 0
    const scale = chords.length > 1 && chords.every((c) => c.notes.length === 1)
    const ms = scale ? 380 : 950
    const end = startClock(ms, () => {
      if (n === chords.length) {
        end()
        setChord(null)
        return
      }
      setChord(n)
      synthAudio.playChord(chords[n].notes, fig.sound, (ms / 1000) * 0.9)
      n += 1
    })
    stop.current = end
  }

  // A run of single notes is one shape, so show all of it. Chords take turns.
  const run = option.chords.length > 1 && option.chords.every((c) => c.notes.length === 1)
  const shown = option.chords[chord ?? 0]
  const on = new Set(run ? option.chords.flatMap((c) => c.notes) : shown.notes)
  const ringing = new Set(chord === null ? [] : shown.notes)
  const sorted = [...on].sort((a, b) => a - b)

  const keys = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  const whites = keys.filter((k) => !isBlack(k))
  const w = 520 / whites.length
  const left = (k: number) => whites.filter((x) => x < k).length * w - (isBlack(k) ? w * 0.31 : 0)
  const mid = (k: number) => left(k) + (isBlack(k) ? w * 0.31 : w / 2)
  const tight = w < 16

  return (
    <figure className="figure">
      <svg viewBox="0 0 520 190" className="plot keys" role="img" aria-label={`${option.label}: ${sorted.map((n) => noteName(n, fig.sharps)).join(', ')}`}>
        {[false, true].map((black) =>
          keys
            .filter((k) => isBlack(k) === black)
            .map((k) => (
              <rect
                key={k}
                className={`${black ? 'b' : 'w'} ${on.has(k) ? 'on' : ''} ${ringing.has(k) ? 'ring' : ''}`}
                x={left(k)}
                y="34"
                width={black ? w * 0.62 : w}
                height={black ? 78 : 130}
              />
            )),
        )}
        {fig.gaps &&
          sorted.slice(1).map((k, i) => {
            const from = mid(sorted[i])
            const to = mid(k)
            return (
              <g key={k}>
                <path className="gap" d={`M${from + 2} 28V20H${to - 2}V28`} />
                <text x={(from + to) / 2} y="14" textAnchor="middle">
                  {k - sorted[i]}
                </text>
              </g>
            )
          })}
        {!tight &&
          sorted.map((k) => (
            <text key={k} x={mid(k)} y={isBlack(k) ? 104 : 155} textAnchor="middle" className="on-key" style={{ fontSize: isBlack(k) ? Math.min(15, w * 0.46) : Math.min(16, w * 0.6) }}>
              {noteName(k, fig.sharps).replace('♭', 'b').replace('♯', '#')}
            </text>
          ))}
      </svg>
      {option.chords.some((c) => c.name) && (
        <ol className="chords">
          {option.chords.map((c, i) => (
            <li key={i} className={i === chord ? 'here' : ''}>
              <b>
                <Music>{c.name ?? ''}</Music>
              </b>
              {c.role && (
                <small>
                  <Music>{c.role}</Music>
                </small>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="options">
        <Options items={fig.options} at={at} onPick={play} />
      </div>
      <figcaption>
        <Music>{option.caption}</Music>
      </figcaption>
    </figure>
  )
}

/* ---------- rhythm ---------- */

function Rhythm({ fig }: { fig: RhythmFigure }) {
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [step, setStep] = useState(-1)
  const option = fig.options[at]

  useEffect(() => {
    if (!playing) return
    const ms = 60000 / fig.bpm / 4
    const late: number[] = []
    let i = -1
    const end = startClock(ms, () => {
      i = (i + 1) % 16
      const now = i
      const hit = () => {
        setStep(now)
        for (const r of option.rows) if (r.steps.includes(now + 1)) synthAudio.playDrum(r.note, now % 4 === 0)
      }
      const wait = (option.swing && now % 2 ? option.swing * ms : 0) + (option.loose ? Math.random() * option.loose : 0)
      if (wait) late.push(window.setTimeout(hit, wait))
      else hit()
    })
    return () => {
      end()
      late.forEach((t) => window.clearTimeout(t))
      setStep(-1)
    }
  }, [playing, option, fig.bpm])

  return (
    <figure className="figure">
      <div className="mini-grid">
        {option.rows.map((r) => (
          <div key={r.name}>
            <span>{r.name}</span>
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} className={`${r.steps.includes(i + 1) ? 'on' : ''} ${i % 4 === 0 ? 'strong' : ''} ${i === step ? 'here' : ''}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="options">
        <button type="button" className="btn small hold" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
          <Icon name={playing ? 'stop' : 'play'} />
          {playing ? 'Stop' : 'Play'}
        </button>
        <Options
          items={fig.options}
          at={at}
          onPick={(i) => {
            setAt(i)
            setPlaying(true)
          }}
        />
      </div>
      <figcaption>{option.caption}</figcaption>
    </figure>
  )
}

/* ---------- the rest ---------- */

/** The last key played on the FANTOM, as the numbers that came down the cable. */
function MidiReadout({ midi }: { midi: ReturnType<typeof useFantomMidi> }) {
  const [last, setLast] = useState<{ note: number; velocity: number } | null>(null)
  const { onNote } = midi
  useEffect(() => onNote((e) => e.type === 'on' && setLast(e)), [onNote])
  const note = last?.note ?? 60
  const velocity = last?.velocity ?? 90
  return (
    <figure className="figure">
      <dl className="readout">
        <div>
          <dt>Key</dt>
          <dd>{note}</dd>
          <dd>
            <Music>{`${noteName(note)}${Math.floor(note / 12) - 1}`}</Music>
          </dd>
        </div>
        <div>
          <dt>How hard</dt>
          <dd>{velocity}</dd>
          <dd>out of 127</dd>
        </div>
      </dl>
      <figcaption>
        {last ? 'That’s the last key you played.' : midi.connected ? 'An example. Play any key to see your own.' : 'An example. Connect the piano and play a key to see your own.'}
      </figcaption>
    </figure>
  )
}

export function FigureView({ fig, midi }: { fig: Figure; midi: ReturnType<typeof useFantomMidi> }) {
  switch (fig.kind) {
    case 'sound':
      return <Sound fig={fig} />
    case 'keys':
      return <Keys fig={fig} />
    case 'rhythm':
      return <Rhythm fig={fig} />
    case 'midi':
      return <MidiReadout midi={midi} />
    case 'chain':
      return (
        <figure className="figure">
          <ol className="chain">
            {fig.links.map((l) => (
              <li key={l.name}>
                <b>{l.name}</b>
                <span>{l.text}</span>
              </li>
            ))}
          </ol>
        </figure>
      )
  }
}
