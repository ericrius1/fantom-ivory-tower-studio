import { clock, LESSONS, SECTIONS, SONG } from '../data/curriculum'
import { lessonProgress, resumePage } from '../sync/useJourney'
import type { JourneyState, Lesson } from '../types/curriculum'

const pct = (sec: number) => `${(sec / SONG.seconds) * 100}%`

interface Props {
  journey: JourneyState
  current: Lesson
  onOpen: (lesson: Lesson) => void
}

export function Home({ journey, current, onOpen }: Props) {
  const page = resumePage(journey.modules[current.id], current)
  const at = current.pages.indexOf(page) + 1
  const started = journey.totalPracticeMinutes > 0 || Object.values(journey.modules).some((m) => m.donePages?.length || m.completedDrills.length)

  return (
    <main className="home">
      <header>
        <div>
          <h1>The Ivory Tower</h1>
          <p>
            {SONG.artist}’s remix, one part at a time.
            {journey.totalPracticeMinutes > 0 && ` You’ve practised for ${duration(journey.totalPracticeMinutes)}.`}
          </p>
        </div>
        <button type="button" className="btn primary go" onClick={() => onOpen(current)}>
          {started ? 'Continue' : 'Start'}
          <small>
            {current.name}, page {at} of {current.pages.length}
          </small>
        </button>
      </header>

      <div className="map">
        <div className="map-times" aria-hidden="true">
          {SECTIONS.map((x) => (
            <span key={x.at} style={{ left: pct(x.at) }}>
              <b>{clock(x.at)}</b> {x.name}
            </span>
          ))}
        </div>
        <div className="map-rules" aria-hidden="true">
          {SECTIONS.map((x) => (
            <i key={x.at} style={{ left: pct(x.at) }} />
          ))}
        </div>
        <ol>
          {LESSONS.map((l) => {
            const p = lessonProgress(journey.modules[l.id], l)
            const state = p === 1 ? 'Learned' : p > 0 ? `${Math.round(p * 100)}%` : ''
            return (
              <li key={l.id}>
                <button type="button" className={l.id === current.id ? 'current' : ''} onClick={() => onOpen(l)}>
                  <span className="map-name">
                    <span>{l.number}</span> {l.name}
                  </span>
                  <span className="map-lane">
                    {l.inSong ? (
                      <span className={`bar ink-${l.ink}`} style={{ left: pct(l.from), width: pct(l.to - l.from) }}>
                        <i style={{ width: `${p * 100}%` }} />
                      </span>
                    ) : (
                      <span className="before">Before you play: scene, tempo and piano link</span>
                    )}
                  </span>
                  <span className="map-state">{state}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="legend">
        <span className="ink-left">Left hand</span>
        <span className="ink-right">Right hand</span>
        <span>Bars show practice. Open Recordings to check saved parts.</span>
      </p>
    </main>
  )
}

function duration(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  const hours = h && `${h} hour${h > 1 ? 's' : ''}`
  const mins = (m || !h) && `${m} minute${m === 1 ? '' : 's'}`
  return [hours, mins].filter(Boolean).join(' and ')
}
