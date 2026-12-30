import { type ReactNode, useEffect } from 'react'
import { say } from '../audio/speech'
import { Panel } from '../components/Panel'
import { Action, Music } from '../components/Text'
import { recordLink } from '../components/Takes'
import { partsOf, ZONES } from '../data/curriculum'
import { isRecorded } from '../sync/progressStore'
import type { Lesson, MasteryLevel, ModuleProgress, SetupStep } from '../types/curriculum'
import type { PageProps } from './context'

function ZoneExample({ bank }: { bank: boolean }) {
  return (
    <figure className="zone-example" aria-label="Example of the FANTOM single-zone screen">
      <figcaption>ZONE VIEW <span>DISP 1</span></figcaption>
      <div className="zone-tone"><span>ZONE 1</span>{bank ? '0006 Big Bass' : 'Tone name'}</div>
      <div className="zone-fields">
        <div className={!bank ? 'field-focus' : ''}>TYPE <b>ACB</b></div>
        <div className={bank ? 'field-focus' : ''}>BANK <b>{bank ? 'SH101' : ''}</b></div>
        <div>CATEGORY</div>
      </div>
      <div className="zone-keys" />
    </figure>
  )
}

/** last is a final step that isn't an instruction, such as saying where a take is kept. It sits under the diagram. */
export function SetupPage({ step, midi, settings, nav, readout, last }: PageProps & { step: SetupStep; last?: ReactNode }) {
  useEffect(() => readout('SETUP', 123), [readout])
  useEffect(() => {
    if (settings.readAloud) say(`${step.title}. ${step.actions.join('. ')}`)
  }, [step, settings.readAloud])

  const linking = step.id === 'm1-f4'
  return (
    <>
      <main className="stage setup">
        <section>
          <h1>{step.title}</h1>
          <ol className={step.actions.join('').length > 135 ? 'todo long' : 'todo'}>
            {step.actions.map((a) => (
              <li key={a}>
                <p>
                  <Action>{a}</Action>
                </p>
              </li>
            ))}
          </ol>
        </section>
        <aside>
          {(step.id === 'm4-f1' || step.id === 'm4-bank') && <ZoneExample bank={step.id === 'm4-bank'} />}
          <Panel actions={step.actions} />
          {last && (
            <ol className="todo final" style={{ counterReset: `n ${step.actions.length}` }}>
              {last}
            </ol>
          )}
          {step.note && (
            <p className="note">
              <Music>{step.note}</Music>
            </p>
          )}
        </aside>
      </main>
      <div className="actions">
        {linking && !midi.connected && (
          <button type="button" className="btn" onClick={midi.connect}>
            Connect piano
          </button>
        )}
        {!linking && midi.dawSynced && (
          <p className="aside">
            <Action>FANTOM still showing the lessons? Press [DAW CTRL] to get its normal screen back.</Action>
          </p>
        )}
        {nav}
      </div>
    </>
  )
}

export function ZonesPage({ nav, readout }: PageProps) {
  useEffect(() => readout('ZONES', 123), [readout])
  return (
    <>
      <main className="stage zones">
        <h1>Where each sound goes</h1>
        <p className="lead">A scene has 16 zones, and each one holds a sound. You’ll fill these in one lesson at a time.</p>
        <table>
          <thead className="sr">
            <tr>
              <th>Zone</th>
              <th>Part</th>
              <th>Sound</th>
            </tr>
          </thead>
          <tbody>
            {ZONES.map((z) => (
              <tr key={z.zone}>
                <td className="zone">{z.zone}</td>
                <th scope="row" className={`ink-${z.hand}`}>
                  {z.name}
                </th>
                <td>{z.sound}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
      <div className="actions">{nav}</div>
    </>
  )
}

const FEELINGS: { value: MasteryLevel; label: string; detail: string }[] = [
  { value: 'practicing', label: 'Still working on it', detail: 'Keep it open on the song map' },
  { value: 'solid', label: 'I’ve got it', detail: 'Ready to move on' },
]

export function WrapPage({
  lesson,
  progress,
  onFeel,
  onNotes,
  nav,
  readout,
}: PageProps & { lesson: Lesson; progress: ModuleProgress; onFeel: (m: MasteryLevel) => void; onNotes: (text: string) => void }) {
  useEffect(() => readout('DONE', lesson.bpm), [lesson.bpm, readout])
  const recorded = isRecorded(progress, lesson)
  const boxes = partsOf(lesson)
    .map((p) => progress.recorded?.[p.key])
    .filter((box) => box && box !== 'Saved')
  const part = lesson.name === 'Set up' ? 'the setup' : lesson.name === 'Whole song' ? 'the whole song' : `the ${lesson.name.toLowerCase()} part`
  return (
    <>
      <main className="stage wrap">
        <header className="wrap-head">
          <h1>How does {part} feel?</h1>
          {recorded === true && (
            <p className="rec-state saved">
              <i className="rec on" /> Recorded{boxes.length ? ` in ${boxes.join(' and ')}` : ''}
            </p>
          )}
          {recorded === false && (
            <p className="rec-state">
              <i className="rec" /> Not recorded yet
              <a className="btn small" href={recordLink(lesson)}>
                {lesson.number === 8 ? 'Save the song' : lesson.number === 3 ? 'Check your drums' : `Record ${part.replace(' part', '')}`}
              </a>
            </p>
          )}
        </header>
        <div className="feel" role="group">
          {FEELINGS.map((f) => (
            <button key={f.value} type="button" aria-pressed={progress.mastery === f.value} onClick={() => onFeel(f.value)}>
              {f.label}
              <small>{f.detail}</small>
            </button>
          ))}
        </div>
        <label className="field">
          Anything to remember?
          <textarea rows={3} value={progress.notes} onChange={(e) => onNotes(e.target.value)} placeholder="The bass sound I picked, slider levels, a tricky change" />
        </label>
      </main>
      <div className="actions">{nav}</div>
    </>
  )
}
