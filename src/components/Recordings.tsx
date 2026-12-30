import { LESSONS, takes } from '../data/curriculum'
import type { JourneyState } from '../types/curriculum'
import { Sheet } from './Sheets'

interface Props {
  journey: JourneyState
  close: () => void
  save: (id: string, slots: Record<string, string>) => void
}

export function Recordings({ journey, close, save }: Props) {
  const used = new Set(Object.values(journey.modules).flatMap(m => Object.values(m.recorded ?? {})))
  return (
    <Sheet title="Recordings" onClose={close}>
      <p>After playback and WRITE → SCENE, log the slots you kept. This is your checklist. It cannot read or change the sequencer. A dimmed slot is already logged.</p>
      <div className="take-list">
        {LESSONS.slice(1).map(l => {
          const slots = journey.modules[l.id]?.recorded ?? {}
          const take = takes[l.number]
          const drum = l.number === 3
          const song = l.number === 8
          const page = drum ? 'm3-playback' : song ? 'm8-f1' : 'record'
          const rows: [string, number][] = drum ? [['Beat', 10], ['Fill', 10]] :
            song ? [] : [[take.name, take.track]]
          if (l.number === 5) rows.push(['Choir', 5])
          if (l.number === 6) rows.push(['Bells', 6])
          return (
            <section key={l.id}>
              <a href={`#/module/${l.id}/${page}`} onClick={close}>
                {song ? 'Arrange the song' : drum ? 'Check drums' : 'Record ' + take.name.toLowerCase()}
              </a>
              {rows.map(([name, track]) => (
                <label key={name}>
                  {name}
                  <select aria-label={name + ' saved slot'} value={slots[name] ?? ''} onChange={e => save(l.id, { ...slots, [name]: e.target.value })}>
                    <option value="">Unconfirmed</option>
                    {Array.from('ABCDEFGH', letter => {
                      const slot = track + '-' + letter
                      return <option key={letter} disabled={slots[name] !== slot && used.has(slot)} value={slot}>{slot}</option>
                    })}
                  </select>
                </label>
              ))}
              {song && <label><input type="checkbox" checked={!!slots.song} onChange={e => save(l.id, { song: e.target.checked ? 'Saved' : '' })} /> Saved and heard the whole song</label>}
            </section>
          )
        })}
      </div>
    </Sheet>
  )
}
