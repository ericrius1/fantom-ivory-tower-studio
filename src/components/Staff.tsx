import { useLayoutEffect, useRef } from 'react'
import { Accidental, Dot, Formatter, Renderer, Stave, StaveConnector, StaveNote, Voice } from 'vexflow/bravura'
import { noteName } from '../data/curriculum'
import type { Drill } from '../types/curriculum'

const durations: Record<number, string> = { 1: 'q', 2: 'h', 3: 'hd', 4: 'w', 8: '1/2' }

// Draw once per exercise. Moving the cursor never re-engraves the music.
function engrave(host: HTMLDivElement, drill: Drill, clefs: string[]) {
  host.replaceChildren()
  const width = Math.max(clefs.length === 2 ? 980 : 640, drill.steps.length * 92 + 80)
  const height = clefs.length === 2 ? 208 : 112
  const renderer = new Renderer(host, Renderer.Backends.SVG)
  renderer.resize(width, height)
  const ctx = renderer.getContext()
  const svg = host.querySelector('svg')!
  host.removeAttribute('style')
  svg.removeAttribute('style')
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
  const staves = clefs.map((clef, i) => new Stave(2, i * 96 - 4, width - 5).addClef(clef).setContext(ctx))
  const start = Math.max(...staves.map(s => s.getNoteStartX()))
  staves.forEach(s => s.setNoteStartX(start + 18).draw())
  if (staves.length === 2) new StaveConnector(staves[0], staves[1]).setContext(ctx).draw()
  const rows = clefs.map((clef, row) => {
    const previous = new Map<string, string>()
    return drill.steps.map(step => {
      const pitches = step.notes.filter(n => Boolean(step.left?.includes(n)) === (clef === 'bass'))
      const names = pitches.map(n => noteName(n, drill.sharps))
      const keys = names.map((name, i) => name[0].toLowerCase() + '/' + (Math.floor(pitches[i] / 12) - 1))
      const note = new StaveNote({ clef, keys, duration: durations[step.beats], autoStem: true }).setStave(staves[row])
      names.forEach((name, i) => {
        const sign = name.includes('♭') ? 'b' : name.includes('♯') ? '#' : ''
        if (sign || previous.get(keys[i])) note.addModifier(new Accidental(sign || 'n'), i)
        previous.set(keys[i], sign)
      })
      if (step.beats === 3) Dot.buildAndAttach([note], { all: true })
      return note
    })
  })
  const voices = rows.map(notes => new Voice().setStrict(false).addTickables(notes))
  const formatter = new Formatter()
  voices.forEach(v => formatter.joinVoices([v]))
  formatter.format(voices, width - start - 55)
  voices.forEach((v,i) => v.draw(ctx, staves[i]))
  return rows[0].map((note, i) => {
    const cursor = document.createElementNS(svg.namespaceURI, 'rect')
    cursor.setAttribute('x', String(note.getAbsoluteX() - 25))
    cursor.setAttribute('y', '3')
    cursor.setAttribute('width', '62')
    cursor.setAttribute('height', String(height - 6))
    cursor.setAttribute('rx', '10')
    cursor.setAttribute('class', 'reading')
    svg.prepend(cursor)
    return [cursor, ...rows.map(row => row[i].getSVGElement())]
  })
}

export function Staff({ drill, index, matched }: { drill: Drill; index: number; matched: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const marks = useRef<ReturnType<typeof engrave>>([])
  const treble = drill.steps.some(s => s.notes.some(n => !s.left?.includes(n)))
  const bass = drill.steps.some(s => s.left?.length)
  const clef = treble && bass ? 'treble bass' : bass ? 'bass' : 'treble'
  const current = useRef(index)
  useLayoutEffect(() => {
    let cancelled = false
    void document.fonts.ready.then(() => {
      if (cancelled) return
      marks.current = engrave(host.current!, drill, clef.split(' '))
      marks.current[current.current].forEach(el => el?.classList.add('active'))
    })
    return () => { cancelled = true; marks.current = [] }
  }, [drill, clef])
  useLayoutEffect(() => {
    current.current = index
    marks.current.forEach((group, i) => group.forEach(el => el?.classList.toggle('active', i === index)))
  }, [index])
  return <div className={'score' + (matched ? ' success' : '')} ref={host} role="img"
    aria-label={clef + ' staff, ' + drill.steps[index].name + ', ' + drill.steps[index].beats + ' beats'} />
}
