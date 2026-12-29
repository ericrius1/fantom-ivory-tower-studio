import { useEffect, useRef, useState } from 'react'
import { startClock } from '../audio/clock'
import { synthAudio } from '../audio/synthEngine'
import { Action, Icon, Music } from '../components/Text'
import { FANTOM_COLORS } from '../midi/fantomProtocol'
import type { Beat } from '../types/curriculum'
import { type PageProps, SPEEDS, stepSpeed } from './context'

const STEPS = Array.from({ length: 16 }, (_, i) => i + 1)

export function BeatPage({ beat, midi, settings, set, commands, nav, readout }: PageProps & { beat: Beat }) {
  const [grid, setGrid] = useState(() => beat.rows.map((r) => r.steps))
  const [row, setRow] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const gridRef = useRef(grid)
  const rowRef = useRef(row)
  gridRef.current = grid
  rowRef.current = row
  const bpm = Math.round((beat.bpm * settings.speed) / 100)
  const { setAllPadsColor, restorePads } = midi

  useEffect(() => readout('BEAT', bpm), [bpm, readout])

  useEffect(() => {
    if (!playing) return
    let step = 0
    const stop = startClock(60000 / bpm / 4, () => {
      step = (step % 16) + 1
      setAt(step)
      beat.rows.forEach((r, i) => {
        if (gridRef.current[i].includes(step)) synthAudio.playDrum(r.note, r.accents.includes(step))
      })
      setAllPadsColor(
        STEPS.map((n) =>
          n === step ? FANTOM_COLORS.WHITE : gridRef.current[rowRef.current].includes(n) ? FANTOM_COLORS.GREEN : FANTOM_COLORS.OFF,
        ),
      )
    })
    return () => {
      stop()
      setAt(0)
      restorePads()
    }
  }, [playing, bpm, beat, setAllPadsColor, restorePads])

  useEffect(() => {
    commands.current = {
      hear: () => setPlaying((p) => !p),
      along: () => setPlaying((p) => !p),
      speed: (d) => set({ speed: stepSpeed(settings.speed, d) }),
      quiet: () => setPlaying(false),
    }
    return () => {
      commands.current = {}
    }
  })

  const toggle = (r: number, step: number) => {
    setRow(r)
    if (!grid[r].includes(step)) synthAudio.playDrum(beat.rows[r].note, true)
    setGrid(grid.map((cells, i) => (i !== r ? cells : cells.includes(step) ? cells.filter((n) => n !== step) : [...cells, step])))
  }

  return (
    <>
      <main className="stage beat">
        <h1>{beat.title}</h1>
        <p className="lead">
          <Action>For each drum: play its key once, then light its steps on the 16 buttons. Press [TR-REC] when you’re done.</Action>
        </p>
        <div className="grid" role="group" aria-label="Sixteen-step beat">
          <span />
          {STEPS.map((n) => (
            <span key={n} className={`count ${n % 4 === 1 ? 'strong' : ''} ${at === n ? 'here' : ''}`}>
              {n}
            </span>
          ))}
          {beat.rows.map((r, i) => (
            <div key={r.name} className={`grid-row ${row === i ? 'current' : ''}`}>
              <button type="button" className="drum" onClick={() => (setRow(i), synthAudio.playDrum(r.note, true))}>
                {r.name}
                <small>
                  key <Music>{r.key}</Music>
                </small>
              </button>
              {STEPS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`cell ${n % 4 === 1 ? 'strong' : ''} ${at === n ? 'here' : ''}`}
                  aria-pressed={grid[i].includes(n)}
                  aria-label={`${r.name}, step ${n}`}
                  onClick={() => toggle(i, n)}
                />
              ))}
            </div>
          ))}
        </div>
      </main>
      <div className="actions">
        <button type="button" className="btn" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
          <Icon name={playing ? 'stop' : 'play'} />
          {playing ? 'Stop' : 'Hear it'}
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
    </>
  )
}
