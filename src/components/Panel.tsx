import { useRef } from 'react'

/**
 * A plan of the FANTOM 6 EX top panel, traced from the owner's manual, with a
 * numbered marker on each control the current step uses.
 */
type Spot = [x: number, y: number]

const zoneX = (n: number) => 227 + (n - 1) * 32.7
const catX = (n: number) => 870 + (n - 1) * 19.5

const SPOTS: Record<string, Spot> = {
  WRITE: [524, 88],
  'DAW CTRL': [524, 204],
  MENU: [524, 225],
  'SCENE SELECT': [765, 97],
  'ZONE VIEW': [765, 152],
  TEMPO: [765, 201],
  SHIFT: [765, 225],
  EXIT: [799, 225],
  ENTER: [834, 225],
  VALUE: [817, 94],
  ARROWS: [817, 177],
  SPLIT: [168, 225],
  'PAN/LEVEL': [181, 103],
  'ZONE 9-16': [181, 73],
  CUTOFF: [931, 80],
  RESONANCE: [902, 111],
  'AMP ENV': [1042, 76],
  A: [962, 111],
  R: [1049, 111],
  STOP: [872, 194],
  PLAY: [902, 194],
  REC: [933, 194],
  E2: [597.4, 226],
  'TR-REC': [969, 194],
  PATTERN: [994, 194],
  GROUP: [1018, 194],
  SONG: [1041, 194],
  'A.PIANO': [catX(1), 221],
  BASS: [catX(6), 221],
  STRINGS: [catX(7), 221],
  BRASS: [catX(8), 221],
  KEYS: [catX(4), 221],
  CHOIR: [catX(10), 221],
  PAD: [catX(12), 221],
  DRUMS: [catX(14), 221],
  'PITCH/MOD': [115, 370],
}

function spotFor(name: string): Spot | null {
  const m = name.match(/^(ZONE SELECT|ZONE ON|SLIDER) (\d)$/)
  if (m) return [zoneX(Number(m[2])), { 'ZONE SELECT': 88, 'ZONE ON': 153, SLIDER: 202 }[m[1]] as number]
  return SPOTS[name] ?? null
}

const SCREEN: Spot = [645, 133]

const whites = Array.from({ length: 36 }, (_, i) => i)
const blacks = Array.from({ length: 61 }, (_, i) => i).filter((n) => [1, 3, 6, 8, 10].includes(n % 12))
const keyW = 1025 / 36

export function Panel({ actions }: { actions: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  // One marker per control; a control used twice keeps its first number.
  const markers: { n: number; at: Spot; label: string }[] = []
  actions.forEach((text, i) => {
    const names = [...text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])
    const spots = names.map((name) => ({ at: spotFor(name), label: name }))
    if (/<[^>]+>|\bTouch\b/.test(text)) spots.push({ at: SCREEN, label: 'Screen' })
    for (const { at, label } of spots) {
      if (at && !markers.some((m) => m.at[0] === at[0] && m.at[1] === at[1])) markers.push({ n: i + 1, at, label })
    }
  })
  if (!markers.length) return null

  // Keep labels in two clear lanes, in panel order so leaders never cross.
  const labels = markers.map(({ at: [x, y], label, n }) => ({
    x, y, n, label, top: y < 160 && !label.startsWith('ZONE ON'), width: 76 + label.length * 23,
    radius: label === 'VALUE' ? 32 : label === 'ARROWS' ? 31 : label === 'Screen' ? 23 : 13,
    center: x,
  }))
  for (const top of [true, false]) {
    const row = labels.filter(m => m.top === top).sort((a, b) => a.x - b.x || a.y - b.y)
    let edge = 0
    for (const m of row) {
      m.center = Math.max(m.x, edge + m.width / 2)
      edge = m.center + m.width / 2
    }
    edge = 1306
    for (const m of row.reverse()) {
      m.center = Math.min(m.center, edge - m.width / 2)
      edge = m.center - m.width / 2
    }
  }

  const drawing = (
    <svg
      className="panel"
      viewBox="0 -85 1306 550"
      role="img"
      aria-label={`Where to find: ${markers.map((m) => `${m.n}, ${m.label}`).join('; ')}`}
    >
      <rect className="panel-body" x="2" y="2" width="1302" height="451" rx="18" />
      <g className="panel-part">
        {/* wheels and lever */}
        <rect x="65" y="137" width="17" height="70" rx="4" />
        <rect x="106" y="137" width="17" height="70" rx="4" />
        <rect x="80" y="356" width="70" height="28" rx="4" />
        {/* zone strips */}
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <g key={n}>
            <rect x={zoneX(n) - 6} y="84" width="12" height="8" rx="2" />
            <circle cx={zoneX(n)} cy="121" r="12" />
            <rect x={zoneX(n) - 6} y="149" width="12" height="8" rx="2" />
            <rect x={zoneX(n) - 8} y="172" width="16" height="60" rx="3" />
          </g>
        ))}
        {/* display and common section */}
        <rect className="panel-screen" x="545" y="74" width="200" height="118" rx="4" />
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <circle key={n} cx={566 + n * 31.4} cy="226" r="9" />
        ))}
        {[88, 128, 152, 178, 204, 225].map((y) => (
          <rect key={y} x="517" y={y - 4} width="14" height="9" rx="2" />
        ))}
        {[97, 128, 152, 177, 201, 225].map((y) => (
          <rect key={y} x="758" y={y - 4} width="14" height="9" rx="2" />
        ))}
        <circle cx="817" cy="94" r="26" />
        {/* Arrows and DEC / INC below the large dial */}
        {[[795, 153], [817, 153], [839, 153], [795, 177], [839, 177], [817, 201]].map(([x,y]) => (
          <rect key={x + '-' + y} x={x - 6} y={y - 4} width="12" height="8" rx="2" />
        ))}
        {[799, 834].map((x) => (
          <rect key={x} x={x - 7} y="221" width="14" height="9" rx="2" />
        ))}
        {/* synth section */}
        {[870, 902, 962, 991, 1020, 1049, 1082].map((x) => (
          <circle key={x} cx={x} cy="111" r="9" />
        ))}
        <circle cx="931" cy="80" r="12" />
        <circle cx="1034" cy="145" r="9" />
        {[969, 1005, 1042].map((x) => (
          <rect key={x} x={x - 9} y="72" width="18" height="9" rx="2" />
        ))}
        {/* sequencer and tone buttons */}
        {[872, 902, 933].map((x) => (
          <rect key={x} x={x - 12} y="189" width="24" height="9" rx="2" />
        ))}
        {[969, 994, 1018, 1041, 1083].map((x) => (
          <rect key={x} x={x - 7} y="189" width="14" height="9" rx="2" />
        ))}
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={catX(i + 1) - 6} y="211" width="12" height="20" rx="1" />
        ))}
        {/* pads */}
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={1108 + (i % 4) * 30} y={71 + Math.floor(i / 4) * 27} width="24" height="21" rx="3" />
        ))}
        {[168, 193].map((x) => (
          <rect key={x} x={x - 6} y="221" width="12" height="9" rx="2" />
        ))}
        {[73, 103, 125, 147].map((y) => (
          <rect key={y} x="175" y={y - 4} width="12" height="9" rx="2" />
        ))}
      </g>
      <g className="panel-keys" transform="translate(0 35)">
        {whites.map((i) => (
          <rect key={i} className="w" x={207 + i * keyW} y="298" width={keyW} height="110" />
        ))}
        {blacks.map((n) => {
          const before = Array.from({ length: n }, (_, i) => i).filter((i) => ![1, 3, 6, 8, 10].includes(i % 12)).length
          return <rect key={n} className="b" x={207 + before * keyW - 8} y="298" width="16" height="70" />
        })}
      </g>
      {labels.map(({ x, y, label, center, radius, top, n }) => {
        const dir = top ? -1 : 1
        const lane = top ? -46 : 298
        const bend = top ? 38 : 242
        const offset = label.startsWith('ZONE ON') ? -16 : label === 'ZONE VIEW' ? -14 : label === 'R' ? 13 : 0
        const end = label === 'PITCH/MOD' ? y - radius : y + dir * radius
        return (
          <g key={label} className="panel-mark">
            <polyline points={label === 'PITCH/MOD' ? x + ',' + end + ' ' + center + ',319' :
              (offset ? x + offset : x) + ',' + (offset ? y : end) + ' ' + (x + offset) + ',' + bend + ' ' + center + ',' + (lane - dir * 21)} />
            <circle cx={x} cy={y} r={radius} />
            <text x={center} y={lane} dy=".34em" textAnchor="middle">
              <tspan>{n} </tspan>{label}
            </text>
          </g>
        )
      })}
    </svg>
  )

  return (
    <>
      <button className="panel-open" type="button" onClick={() => dialog.current?.showModal()} aria-label="Enlarge control diagram">
        {drawing}
        <span>Enlarge diagram</span>
      </button>
      <dialog className="panel-detail" ref={dialog} aria-label="FANTOM controls" onClick={() => dialog.current?.close()}>
        {drawing}
        <button type="button" className="btn">Close diagram</button>
      </dialog>
    </>
  )
}
