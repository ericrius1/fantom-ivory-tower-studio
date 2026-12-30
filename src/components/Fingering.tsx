import { useEffect, useState } from 'react'
import { noteName } from '../data/curriculum'
import type { Drill } from '../types/curriculum'
import type { PageProps } from '../pages/context'
import { Sheet } from './Sheets'
import { Music } from './Text'

const names = ['', 'Thumb', 'Index', 'Middle', 'Ring', 'Little']
const tips: Record<string, string> = {
  'd1-anchors': 'Let your forearm travel right. Release each note as the next finger lands. Your thumb can leave middle C long before your little finger reaches the high C.',
  'd2-triads': 'Shape the chord silently first. Let the fingers land together, then release the weight of your hand before changing shape.',
  'd2-ostinato': 'Stay close to the keys. Let each finger spring back just enough for the key to rise between attacks.',
  'd3-kick-snare': 'Rest both fingertips on their keys. Shift a little weight from one to the other, keeping the wrist loose.',
  'd4-roots': 'Look at the next bass key before you release this one. Move your forearm sideways to bring the finger over it.',
  'd4-octave': 'Let the hand rock gently from the little finger to the thumb. Release the low note as you move so you never have to hold the octave wide.',
  'd5-swell': 'Set the fingertips on the keys before pressing. Listen for all the notes starting and ending together.',
  'd5-main-chords': 'Compare two adjacent shapes. Notice which fingers can stay near the same keys and let the rest move the shortest comfortable distance.',
  'd6-phrase1': 'Look toward the landing key before the leap. Let your arm carry the hand across, then settle on the long note.',
  'd6-phrase2': 'Play slowly enough to feel one finger passing the sound to the next. Keep your fingertips near the keys between notes.',
  'd6-twohands': 'Practise each hand separately. Then place both fingertips on the keys before playing them together.',
  'd7-bsection': 'Rehearse the change between two shapes in silence. Move the hand as a unit and check that every finger arrives together.',
  'd7-finale': 'When the chord changes register, release it and move your whole hand. Let your eyes find the next thumb position first.',
  'd8-medley-cue': 'Practise one transition at a time. Look ahead to the next hand shape while the current chord rings.',
}

const anchors = [
  'Start with your right thumb on middle C. Let the other fingers curve naturally.',
  'Reach slightly into the keyboard with your index finger for the black key.',
  'Bring your forearm right so the middle finger lands comfortably on G.',
  'Let your ring finger meet the black key. Keep your wrist level and loose.',
  'Settle on the upper C with a rounded little finger. Let your thumb relax.',
]

export function Fingering({ drill, initial, onNote, close }: { drill: Drill; initial: number; onNote: PageProps['midi']['onNote']; close: () => void }) {
  const [index, select] = useState(initial)
  const step = drill.steps[index]
  useEffect(() => {
    const down = new Set<number>()
    return onNote(({ type, note }) => {
      if (type !== 'on') {
        down.delete(note)
        return
      }
      down.add(note)
      const matches = drill.steps.map(s => s.notes.length === down.size && s.notes.every(n => down.has(n)))
      select(i => {
        const next = (i + 1) % drill.steps.length
        if (matches[next]) return next
        const found = matches.indexOf(true)
        return found < 0 ? i : found
      })
    })
  }, [onNote, drill])

  return (
    <Sheet title="Fingering" onClose={close}>
      <div className="finger-guide">
        <p className="label">{drill.title} · {index + 1} of {drill.steps.length}</p>
        <div className="finger-steps" aria-label="Choose a step">
          {drill.steps.map((s, i) => (
            <button type="button" key={s.id} aria-current={i === index ? 'step' : undefined} onClick={() => select(i)}>
              <Music>{s.name}</Music>
              <small>{s.notes.map(n => s.fingers?.[n]).join(' · ')}</small>
            </button>
          ))}
        </div>
        {(['left','right'] as const).map(hand => {
          const left = hand === 'left'
          const notes = step.notes.filter(n => Boolean(step.left?.includes(n)) === left)
          if (!notes.length) return null
          return (
            <section key={hand} style={{ '--hand': left ? 'var(--left)' : 'var(--right)' } as React.CSSProperties}>
              <h3>{left ? 'Left' : 'Right'} hand</h3>
              <div className="finger-map">
                {(left ? [5,4,3,2,1] : [1,2,3,4,5]).map(f => {
                  const note = notes.find(n => step.fingers?.[n] === f)
                  return <div key={f} className={note !== undefined ? 'chosen' : ''}>
                    <b>{f}</b>{names[f]}
                    <strong>{note !== undefined && <Music>{noteName(note, drill.sharps)}</Music>}</strong>
                  </div>
                })}
              </div>
            </section>
          )
        })}
        {drill.id === 'd1-anchors' && <p className="finger-cue">{anchors[index]}</p>}
        <p>{tips[drill.id]}</p>
        <p className="label">Choose a step or play its keys to see a suggested fingering. MIDI detects notes only. Your lesson stays in place.</p>
      </div>
    </Sheet>
  )
}
