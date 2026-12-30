import { isBlack, noteName } from '../data/curriculum'
import type { Drill, DrillStep } from '../types/curriculum'
import { Music } from './Text'

const LOW = 36
const HIGH = 96

/** Whole octaves around the drill, at least two, so the keys stay big. */
export function rangeFor(drill: Drill): [number, number] {
  const all = drill.steps.flatMap((x) => x.notes)
  let lo = Math.floor(Math.min(...all) / 12) * 12
  let hi = Math.ceil((Math.max(...all) + 1) / 12) * 12
  while (hi - lo < 24) {
    if (lo > 48) lo -= 12
    else hi += 12
  }
  return [Math.max(LOW, lo), Math.min(HIGH, hi)]
}

interface Props {
  range: [number, number]
  step: DrillStep
  sharps?: boolean
  held: number[]
  matched: boolean
  onTap: (note: number) => void
}

export function Keyboard({ range: [lo, hi], step, sharps, held, matched, onTap }: Props) {
  const keys = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  const whites = keys.filter((k) => !isBlack(k))
  const unit = 100 / whites.length
  const target = new Set(step.notes)
  const left = new Set(step.left)
  const down = new Set(held)

  const cls = (k: number) => {
    const on = target.has(k)
    return ['key', isBlack(k) ? 'black' : 'white', on && (left.has(k) ? 'left' : 'right'), down.has(k) && (on ? 'pressed' : 'other'), on && matched && 'matched']
      .filter(Boolean)
      .join(' ')
  }

  return (
    <div className="keyboard" role="group" aria-label="Piano keys">
      {keys.map((k) => {
        const before = whites.filter((w) => w < k).length
        const style = isBlack(k) ? { left: `${(before - 0.31) * unit}%`, width: `${unit * 0.62}%` } : { left: `${before * unit}%`, width: `${unit}%` }
        const on = target.has(k)
        return (
          <button key={k} type="button" className={cls(k)} style={style} tabIndex={-1} aria-label={noteName(k, sharps)} onPointerDown={() => onTap(k)}>
            {on && step.fingers?.[k] && <span className="finger">{step.fingers[k]}</span>}
            {on && (
              <span className="name">
                <Music>{noteName(k, sharps)}</Music>
              </span>
            )}
            {!on && k === 60 && <span className="middle">middle C</span>}
          </button>
        )
      })}
    </div>
  )
}

/** The whole 61-key bed, with the part shown above marked on it. */
export function KeyMap({ range: [lo, hi], step, held }: { range: [number, number]; step: DrillStep; held: number[] }) {
  const w = 10
  const whiteIndex = (k: number) => Array.from({ length: k - LOW }, (_, i) => LOW + i).filter((x) => !isBlack(x)).length
  const all = Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i)
  const x = (k: number) => whiteIndex(k) * w - (isBlack(k) ? 3 : 0)
  const fill = (k: number) => held.includes(k) ? 'down' : (step.notes.includes(k) ? (step.left?.includes(k) ? 'left' : 'right') : isBlack(k) ? 'b' : 'w')
  return (
    <svg className="keymap" viewBox="-2 -2 364 40" role="img" aria-label="Where these keys are on the whole keyboard">
      {[false, true].map((black) =>
        all
          .filter((k) => isBlack(k) === black)
          .map((k) => <rect key={k} className={fill(k)} x={x(k)} y="0" width={black ? 6 : w} height={black ? 22 : 36} />),
      )}
      <rect className="window" x={x(lo)} y="-1" width={x(hi) + w - x(lo)} height="38" />
    </svg>
  )
}
