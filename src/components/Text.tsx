import type { ReactNode } from 'react'

/** Drawn, because the typeface has no ♭ or ♯ and system ones are hairline thin. */
const Accidental = ({ sharp }: { sharp: boolean }) => (
  <svg className="accidental" viewBox={sharp ? '0 0 13 22' : '0 0 10 22'} role="img" aria-label={sharp ? ' sharp' : ' flat'}>
    {sharp ? (
      <>
        <path d="M4.4 3.2V21M8.8 1V18.8" strokeWidth="2.1" />
        <path d="M.8 9.6l11.4-3M.8 15.8l11.4-3" strokeWidth="3" />
      </>
    ) : (
      <path d="M1.9.5V20.2C5.6 17.6 8.4 15.2 8.4 12.4 8.4 9.4 4.6 9 1.9 11.8" strokeWidth="2.6" strokeLinejoin="round" />
    )}
  </svg>
)

/** Flats and sharps drawn as raised accidentals, so "B♭" is one clear shape. */
export function Music({ children }: { children: string }) {
  return (
    <>
      {children.split(/([♭♯])/).map((part, i) =>
        part === '♭' || part === '♯' ? <Accidental key={i} sharp={part === '♯'} /> : part,
      )}
    </>
  )
}

/** Turns [WRITE] into a panel key and <OK> into a touch target. */
export function Action({ children }: { children: string }) {
  const out: ReactNode[] = children.split(/(\[[^\]]+\]|<[^>]+>)/).map((part, i) => {
    if (part.startsWith('[')) return <kbd key={i}>{part.slice(1, -1)}</kbd>
    if (part.startsWith('<')) return <span key={i} className="touch">{part.slice(1, -1)}</span>
    return <Music key={i}>{part}</Music>
  })
  return <>{out}</>
}

const PATHS = {
  play: 'M7 4.5v15l12-7.5z',
  stop: 'M6 6h12v12H6z',
}

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
    <path d={PATHS[name]} fill="currentColor" />
  </svg>
)
