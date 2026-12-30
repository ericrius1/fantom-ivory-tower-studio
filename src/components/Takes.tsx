import { LESSONS, partsOf, recordStart } from '../data/curriculum'
import { isRecorded } from '../sync/progressStore'
import type { JourneyState, Lesson } from '../types/curriculum'

/** Each track on the FANTOM holds eight patterns, A to H. */
const LETTERS = [...'ABCDEFGH']

export type SaveTake = (lessonId: string, key: string, box: string) => void

/** Boxes kept for some other part, so two parts never claim the same one. */
function boxesInUse(journey: JourneyState, except: string) {
  const used = new Set<string>()
  for (const m of Object.values(journey.modules)) {
    for (const [key, box] of Object.entries(m.recorded ?? {})) if (box && key !== except) used.add(box)
  }
  return used
}

export const recordLink = (lesson: Lesson) => `#/module/${lesson.id}/${recordStart(lesson)?.id ?? ''}`

/** The last step of a saving page: say where the take is kept. This is what finishes the lesson. */
export function KeepStep({ lesson, journey, onSave }: { lesson: Lesson; journey: JourneyState; onSave: SaveTake }) {
  const parts = partsOf(lesson)
  const kept = journey.modules[lesson.id]?.recorded ?? {}
  const saved = isRecorded(journey.modules[lesson.id], lesson)
  const song = parts[0]?.key === 'song'
  const several = parts.filter((p) => !p.optional).length > 1
  return (
    <li className={saved ? 'keep saved' : 'keep'}>
      <div>
        <div className="ask">
          <p>{song ? 'Did it play all the way through?' : several ? 'Tap the boxes you kept.' : 'Tap the box you kept.'}</p>
          <p className="kept" role="status">
            {saved ? (song ? 'Recorded. The song is saved in your scene.' : 'Recorded. It’s part of your song now.') : 'This finishes the lesson.'}
          </p>
        </div>
        {song ? (
          <button type="button" className="box wide" aria-pressed={Boolean(kept.song)} onClick={() => onSave(lesson.id, 'song', kept.song ? '' : 'Saved')}>
            Yes, it’s saved and plays back
          </button>
        ) : (
          parts.map((p) => {
            const used = boxesInUse(journey, p.key)
            return (
              // Laid out like the FANTOM's pattern screen: a track, then its boxes A to H.
              <div key={p.key} className="boxes" role="group" aria-label={`${p.name}: the box you kept`}>
                <span className="box-name">
                  {p.name}
                  <small>
                    Track {p.track}
                    {p.optional && ', optional'}
                  </small>
                </span>
                {LETTERS.map((letter) => {
                  const box = `${p.track}-${letter}`
                  const on = kept[p.key] === box
                  return (
                    <button
                      key={box}
                      type="button"
                      className="box"
                      aria-label={box}
                      aria-pressed={on}
                      disabled={!on && used.has(box)}
                      onClick={() => onSave(lesson.id, p.key, on ? '' : box)}
                    >
                      {letter}
                    </button>
                  )
                })}
              </div>
            )
          })
        )}
      </div>
    </li>
  )
}

/** Every part of the song, and which are already on the FANTOM. */
export function PartsList({ journey }: { journey: JourneyState }) {
  return (
    <li className="keep">
      <div>
        <p>Every part should be recorded before you build the song.</p>
        <ul className="parts">
          {LESSONS.filter((l) => l.number < 8 && partsOf(l).length).map((l) => {
            const kept = journey.modules[l.id]?.recorded ?? {}
            const saved = isRecorded(journey.modules[l.id], l)
            const boxes = partsOf(l)
              .map((p) => kept[p.key])
              .filter(Boolean)
            return (
              <li key={l.id} className={saved ? 'saved' : ''}>
                <span>{l.name}</span>
                {saved ? <span className="where">{boxes.join(', ')}</span> : <a href={recordLink(l)}>Record it</a>}
              </li>
            )
          })}
        </ul>
      </div>
    </li>
  )
}
