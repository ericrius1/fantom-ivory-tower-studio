import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Fingering } from '../components/Fingering'
import { Staff } from '../components/Staff'
import { say } from '../audio/speech'
import { synthAudio } from '../audio/synthEngine'
import { Keyboard, KeyMap, rangeFor } from '../components/Keyboard'
import { Icon, Music } from '../components/Text'
import { forFantom, noteName } from '../data/curriculum'
import { FANTOM_COLORS } from '../midi/fantomProtocol'
import type { Drill, DrillStep } from '../types/curriculum'
import { BACK_KEY, NEXT_KEY, type PageProps, SPEEDS, stepSpeed } from './context'

type Mode = 'wait' | 'hear' | 'along'

/** How early you can play a step in "Play along" and still have it count. */
const EARLY_MS = 220

function satisfied(step: DrillStep, held: Iterable<number>, fresh: Map<number, number>) {
  // Any octave counts, but two Cs in the step need two Cs on the keys.
  const have = new Map<number, number>()
  for (const n of held) have.set(n % 12, (have.get(n % 12) ?? 0) + 1)
  const need = new Map<number, number>()
  for (const n of step.notes) need.set(n % 12, (need.get(n % 12) ?? 0) + 1)
  // At least one note must be newly played, so holding a chord can't skip ahead.
  const struck = [...fresh.keys()].some((n) => need.has(n % 12))
  return struck && [...need].every(([pc, count]) => (have.get(pc) ?? 0) >= count)
}

/** In two-hand steps the name itself says which hand plays what. */
const StepName = ({ step }: { step: DrillStep }) => {
  const [low, high] = step.name.split(' + ')
  if (!high || !step.left) return <Music>{step.name}</Music>
  return (
    <>
      <span className="ink-left">
        <Music>{low}</Music>
      </span>{' '}
      <span className="ink-right">
        <Music>{high}</Music>
      </span>
    </>
  )
}

export function PlayPage({ drill, closeFingering, done, midi, settings, set, commands, nav, onDone, paused, readout }: PageProps & { drill: Drill; closeFingering?: () => void; done: boolean }) {
  const [idx, setIdx] = useState(0)
  /** The step just played, kept on screen briefly so you can see it landed. */
  const [landed, setLanded] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('wait')
  const [rounds, setRounds] = useState(0)
  const [countIn, setCountIn] = useState<number | null>(null)
  const [hits, setHits] = useState<number[]>([])
  const [result, setResult] = useState<string | null>(null)
  const [taps, setTaps] = useState<number[]>([])

  const steps = drill.steps
  const bpm = Math.round((drill.bpm * settings.speed) / 100)
  const range = rangeFor(drill)

  const live = useRef({ idx: 0, mode: 'wait' as Mode, hits: [] as number[] })
  const held = useRef(new Set<number>(midi.activeNotes))
  const tapped = useRef(new Set<number>())
  const fresh = useRef(new Map<number, number>())
  const landTimer = useRef(0)

  const goTo = useCallback((i: number) => {
    live.current.idx = i
    setIdx(i)
  }, [])

  const clearTaps = () => {
    tapped.current.clear()
    setTaps([])
  }

  const land = (i: number) => {
    window.clearTimeout(landTimer.current)
    setLanded(i)
    landTimer.current = window.setTimeout(() => setLanded(null), 650)
    midi.flashPads(FANTOM_COLORS.GREEN)
  }

  const check = () => {
    const { idx: i, mode: m } = live.current
    if (m === 'hear' || !satisfied(steps[i], [...held.current, ...tapped.current], fresh.current)) return
    if (m === 'along') {
      if (live.current.hits.includes(i)) return
      live.current.hits = [...live.current.hits, i]
      setHits(live.current.hits)
      midi.flashPads(FANTOM_COLORS.GREEN)
      return
    }
    fresh.current.clear()
    clearTaps()
    land(i)
    if (i === steps.length - 1) {
      setRounds((r) => r + 1)
      onDone()
    }
    goTo((i + 1) % steps.length)
  }

  const strike = (note: number, onScreen: boolean) => {
    if (paused || note === NEXT_KEY || note === BACK_KEY) return
    setLanded(null)
    if (onScreen) {
      tapped.current.add(note)
      setTaps([...tapped.current])
    } else held.current.add(note)
    fresh.current.set(note, performance.now())
    check()
  }

  const strikeRef = useRef(strike)
  const checkRef = useRef(check)
  useLayoutEffect(() => {
    strikeRef.current = strike
    checkRef.current = check
  })

  const { onNote } = midi
  useEffect(
    () =>
      onNote((e) => {
        if (e.type === 'on') strikeRef.current(e.note, false)
        else held.current.delete(e.note)
      }),
    [onNote],
  )

  const sound = useCallback(
    (step: DrillStep) => {
      const sec = Math.min(4, (step.beats * 60) / bpm) * 0.92
      if (settings.soundOnFantom && midi.connected) step.notes.forEach((n) => midi.playNoteOnFantom(n, 84, sec * 1000, 0))
      else synthAudio.playChord(step.notes, drill.sound, sec)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bpm, drill.sound, settings.soundOnFantom, midi.connected, midi.playNoteOnFantom],
  )

  // The timeline behind "Hear it" and "Play along".
  useEffect(() => {
    if (mode === 'wait') return
    const beat = 60000 / bpm
    let when = performance.now() + 80
    let timer = 0
    const at = (fn: () => void) => {
      timer = window.setTimeout(fn, Math.max(0, when - performance.now()))
    }

    const startStep = (i: number) => {
      if (i === steps.length) {
        if (mode === 'hear') {
          goTo(0)
          setMode('wait')
          return
        }
        const n = live.current.hits.length
        setResult(n === steps.length ? 'All in time. Going round again.' : `${n} of ${steps.length} in time. Going round again.`)
        if (n === steps.length) {
          setRounds((r) => r + 1)
          onDone()
        }
        live.current.hits = []
        setHits([])
        i = 0
      }
      // The score for the last round stays up for the first two steps of the next.
      else if (i === 2) setResult(null)
      goTo(i)
      if (mode === 'hear') sound(steps[i])
      else {
        const now = performance.now()
        for (const [n, t] of fresh.current) if (now - t > EARLY_MS) fresh.current.delete(n)
        checkRef.current()
      }
      let b = 0
      const tick = () => {
        if (mode === 'along') synthAudio.playClick(b === 0)
        b += 1
        when += beat
        at(b < steps[i].beats ? tick : () => startStep(i + 1))
      }
      tick()
    }

    if (mode === 'hear') at(() => startStep(live.current.idx))
    else {
      goTo(0)
      live.current.hits = []
      setHits([])
      let left = 4
      const count = () => {
        if (left === 0) {
          setCountIn(null)
          startStep(0)
          return
        }
        setCountIn(left)
        synthAudio.playClick(left === 4)
        left -= 1
        when += beat
        at(count)
      }
      at(count)
    }
    return () => {
      window.clearTimeout(timer)
      setCountIn(null)
    }
    // onDone changes identity as progress saves; the timeline must not restart then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, bpm, steps, goTo, sound])

  const change = (m: Mode) => {
    const next = mode === m ? 'wait' : m
    live.current.mode = next
    fresh.current.clear()
    clearTaps()
    setLanded(null)
    setResult(null)
    setHits([])
    if (mode === 'along' || next === 'along') goTo(0)
    setMode(next)
  }
  // "Hear it" ends by itself, so keep the live copy in step with the state.
  live.current.mode = mode

  useEffect(() => {
    commands.current = {
      hear: () => change('hear'),
      along: () => change('along'),
      speed: (d) => set({ speed: stepSpeed(settings.speed, d) }),
      quiet: () => mode !== 'wait' && change('wait'),
    }
    return () => {
      commands.current = {}
    }
  })

  const target = steps[idx]
  useEffect(() => readout(forFantom(target.name), bpm), [target, bpm, readout])
  useEffect(() => {
    if (settings.readAloud && mode === 'wait') say(target.name)
  }, [target, mode, settings.readAloud])
  useEffect(() => () => window.clearTimeout(landTimer.current), [])

  const shownIdx = landed ?? idx
  const shown = steps[shownIdx]
  const upNext = steps[(shownIdx + 1) % steps.length]
  const names = (step: DrillStep) => step.notes.map((n) => noteName(n, drill.sharps)).join('  ')
  const hint =
    result ??
    (mode === 'wait' && idx === 0 && landed === null && rounds > 0
      ? `That’s ${rounds === 1 ? 'once' : rounds === 2 ? 'twice' : `${rounds} times`} through. Go again, or move on.`
      : shown.hint)
  const status = countIn !== null ? 'Get ready' : mode === 'hear' ? 'Listen' : mode === 'along' ? 'Play along' : 'Your turn'

  return (
    <>
      <main className={`stage play ${landed !== null ? 'landed' : ''}`}>
        <section className="now" aria-live="polite">
          <p className="label">
            {drill.title} <small>{shown.beats} {shown.beats === 1 ? 'beat' : 'beats'}</small> <span>{landed !== null ? 'Yes' : status}</span>
            {done && <span className="done-note">Learned</span>}
          </p>
          <h1 className={shown.name.length > 4 ? 'wide' : ''}>{countIn ?? <StepName step={shown} />}</h1>
          <p className="hint">{countIn === null && hint ? <Music>{hint}</Music> : '\u00a0'}</p>
        </section>
        <aside className="then">
          <p className="label">Coming up</p>
          <p className={`then-name ${upNext.name.length > 4 ? 'wide' : ''}`}>
            <StepName step={upNext} />
          </p>
          <p className="then-notes">{upNext.notes.length > 2 ? <Music>{names(upNext)}</Music> : '\u00a0'}</p>
          <KeyMap range={range} step={shown} held={midi.activeNotes} />
        </aside>
        <Staff drill={drill} index={shownIdx} matched={landed !== null || (mode === 'along' && hits.includes(idx))} />
        <ol className="line" aria-label="All the steps">
          {steps.map((x, i) => (
            <li key={x.id}>
              <button
                type="button"
                className={i === shownIdx ? 'here' : (mode === 'along' ? hits.includes(i) : i < idx || (landed !== null && idx === 0)) ? 'past' : ''}
                aria-current={i === shownIdx ? 'step' : undefined}
                style={{ flexGrow: x.beats }}
                onClick={() => {
                  if (mode !== 'wait') return
                  setLanded(null)
                  fresh.current.clear()
                  goTo(i)
                  sound(x)
                }}
              >
                <Music>{x.name}</Music>
              </button>
            </li>
          ))}
        </ol>
      </main>
      <div className="actions">
        <button type="button" className="btn" aria-pressed={mode === 'hear'} onClick={() => change('hear')}>
          <Icon name={mode === 'hear' ? 'stop' : 'play'} />
          {mode === 'hear' ? 'Stop' : 'Hear it'}
        </button>
        <button type="button" className="btn" aria-pressed={mode === 'along'} onClick={() => change('along')}>
          <Icon name={mode === 'along' ? 'stop' : 'play'} />
          {mode === 'along' ? 'Stop' : 'Play along'}
        </button>
        <div className="stepper" role="group" aria-label="Speed">
          <button type="button" aria-label="Slower" disabled={settings.speed === SPEEDS[0]} onClick={() => set({ speed: stepSpeed(settings.speed, -1) })}>
            −
          </button>
          <output>{settings.speed}% speed</output>
          <button type="button" aria-label="Faster" disabled={settings.speed === 100} onClick={() => set({ speed: stepSpeed(settings.speed, 1) })}>
            +
          </button>
        </div>
        {nav}
      </div>
      {closeFingering && <Fingering drill={drill} initial={shownIdx} onNote={onNote} close={closeFingering} />}
      <Keyboard
        range={range}
        step={shown}
        sharps={drill.sharps}
        held={[...midi.activeNotes, ...taps]}
        matched={landed !== null || (mode === 'along' && hits.includes(idx))}
        onTap={(n) => {
          if (settings.soundOnFantom && midi.connected) midi.playNoteOnFantom(n, 84, 500, 0)
          else synthAudio.playNote(n, drill.sound, 0.6)
          strike(n, true)
        }}
      />
    </>
  )
}
