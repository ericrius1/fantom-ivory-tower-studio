import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { hush } from './audio/speech'
import { Recordings } from './components/Recordings'
import { DiveSheet } from './components/Dive'
import { NotesSheet, SettingsSheet } from './components/Sheets'
import { FANTOM_TRACK_HEADERS, LESSONS } from './data/curriculum'
import { diveFor } from './data/dives'
import { CLIP_STATE, FANTOM_COLORS } from './midi/fantomProtocol'
import { type FantomRemoteAction, type ScreenSnapshot, useFantomMidi } from './midi/useFantomMidi'
import { BeatPage } from './pages/BeatPage'
import { BACK_KEY, type Commands, NEXT_KEY, type PageProps, type Settings } from './pages/context'
import { Home } from './pages/Home'
import { ListenPage } from './pages/ListenPage'
import { PlayPage } from './pages/PlayPage'
import { SetupPage, WrapPage, ZonesPage } from './pages/TextPages'
import { buildAiContext, emptyProgress, isPageDone } from './sync/progressStore'
import { findLesson, lessonProgress, resumePage, useJourney } from './sync/useJourney'
import type { Lesson, Page } from './types/curriculum'

const SETTINGS_KEY = 'fantom_ivory_tower_settings_v2'
const DEFAULTS: Settings = { theme: 'auto', readAloud: false, soundOnFantom: false, pageKeys: true, speed: 80 }

function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

/** #/module/<lesson>/<page>. Links from before pages existed still open the lesson. */
function readRoute(): { lesson?: Lesson; page?: Page } {
  const [, lessonId, pageId] = window.location.hash.match(/module\/([\w-]+)(?:\/([\w-]+))?/) ?? []
  const lesson = findLesson(lessonId)
  return { lesson, page: lesson?.pages.find((p) => p.id === pageId) }
}

const linkTo = (lesson: Lesson, page: Page) => `#/module/${lesson.id}/${page.id}`

const PAD_COLORS = [
  ...Array(8).fill(FANTOM_COLORS.LIGHT_BLUE),
  FANTOM_COLORS.GREEN,
  FANTOM_COLORS.GREEN,
  FANTOM_COLORS.YELLOW,
  FANTOM_COLORS.YELLOW,
  FANTOM_COLORS.WHITE,
  FANTOM_COLORS.WHITE,
  FANTOM_COLORS.ORANGE,
  FANTOM_COLORS.ORANGE,
]

export function App() {
  const sync = useJourney()
  const { journey, visitPage, finishPage, patchLesson, addMinute } = sync
  const [route, setRoute] = useState(readRoute)
  const [settings, setSettings] = useState(loadSettings)
  const [sheet, setSheet] = useState<'notes' | 'settings' | 'dive' | 'fingering' | 'recordings' | null>(null)
  const [display, setDisplay] = useState({ text: 'IVORY', bpm: 123 })
  const commands = useRef<Commands>({})
  const lastActive = useRef(0)

  const set = useCallback((patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch })), [])
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // Settings last for this visit only.
    }
    document.documentElement.dataset.theme = settings.theme
    if (!settings.readAloud) hush()
  }, [settings])

  // The address bar is the only record of where you are, so Back works.
  useEffect(() => {
    const on = () => setRoute(readRoute())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const lesson = route.lesson
  const page = lesson ? (route.page ?? resumePage(journey.modules[lesson.id], lesson)) : undefined
  const current = lesson ?? findLesson(journey.currentModuleId) ?? LESSONS[0]

  useEffect(() => {
    if (lesson && page) visitPage(lesson, page)
    setSheet((open) => (open === 'dive' || open === 'fingering' ? null : open))
    window.scrollTo(0, 0)
    hush()
  }, [lesson, page, visitPage])

  const go = (hash: string) => {
    window.location.hash = hash
  }
  const openLesson = (l: Lesson) => go(linkTo(l, resumePage(journey.modules[l.id], l)))
  const index = lesson && page ? lesson.pages.indexOf(page) : -1

  const dive = lesson && page ? diveFor(lesson.id, page.id) : undefined
  const openDive = () => {
    if (!lesson || !dive) return
    commands.current.quiet?.()
    hush()
    if (!journey.modules[lesson.id]?.dives?.includes(dive.id)) patchLesson(lesson.id, (m) => ({ dives: [...(m.dives ?? []), dive.id] }))
    setSheet('dive')
  }

  const next = () => {
    if (!lesson || !page) return openLesson(current)
    // A drill counts once it's been played; everything else counts once it's been read.
    if (page.kind !== 'play') finishPage(lesson, page)
    if (index < lesson.pages.length - 1) return go(linkTo(lesson, lesson.pages[index + 1]))
    const after = LESSONS[lesson.number]
    go(after ? linkTo(after, after.pages[0]) : '#/')
  }
  const back = () => {
    if (!lesson) return
    go(index > 0 ? linkTo(lesson, lesson.pages[index - 1]) : '#/')
  }

  const remote = useRef<(a: FantomRemoteAction) => void>(() => {})
  const midi = useFantomMidi(useCallback((a: FantomRemoteAction) => remote.current(a), []))
  const { onNote, pushFullScreen, connected, setBeatDisplay, setTempoDisplay } = midi

  const snapshot = useMemo<ScreenSnapshot>(() => {
    const row = current.number - 1
    // Each lesson is a row of six cells on the FANTOM that fills as you go.
    const grid = LESSONS.map((l, r) => {
      const filled = Math.floor(lessonProgress(journey.modules[l.id], l) * 6)
      return Array.from({ length: 6 }, (_, c) =>
        c < filled ? CLIP_STATE.CLIP_PLAYING : r === row && c === filled ? CLIP_STATE.CLIP_TRIGGERED_PLAY : CLIP_STATE.EMPTY,
      )
    })
    const pads = [...PAD_COLORS]
    pads[row] = FANTOM_COLORS.GREEN
    return {
      tracks: FANTOM_TRACK_HEADERS,
      scenes: LESSONS.map((l) => l.code),
      beatText: display.text,
      tempoText: display.bpm.toFixed(2).slice(0, 6),
      grid,
      pads,
      activeSceneRow: row,
      playLit: false,
      metronomeLit: false,
    }
  }, [current, journey.modules, display])

  // Redraw everything only when the lesson or progress changes. Notes and tempo
  // change on every step and go out on their own.
  const screenKey = JSON.stringify([snapshot.grid, snapshot.activeSceneRow])
  const snapshotRef = useRef(snapshot)
  snapshotRef.current = snapshot
  useEffect(() => {
    pushFullScreen(snapshotRef.current)
  }, [connected, screenKey, pushFullScreen])

  const readout = useCallback(
    (text: string, bpm: number) => {
      setDisplay({ text, bpm })
      setBeatDisplay(text)
      setTempoDisplay(bpm)
    },
    [setBeatDisplay, setTempoDisplay],
  )

  const control = (a: FantomRemoteAction) => {
    lastActive.current = Date.now()
    const openNumber = (n: number) => LESSONS[n] && openLesson(LESSONS[n])
    // With the deeper section open, page controls fold it away and page sounds stay off.
    if (sheet === 'fingering' || sheet === 'recordings') {
      if (a.type === 'prev_step' || a.type === 'next_step' || (a.type === 'pad_hit' && [12, 13].includes(a.index ?? -1))) fold()
      return
    }
    if (sheet === 'dive') {
      const i = a.type === 'pad_hit' ? (a.index ?? 0) : -1
      if (a.type === 'prev_step' || a.type === 'next_step' || i === 12 || i === 13 || i === 15) return setSheet(null)
      if (a.type === 'play' || a.type === 'metronome' || (i >= 8 && i < 12)) return
    }
    switch (a.type) {
      case 'select_module':
        return openNumber(a.index ?? 0)
      case 'clip_tap':
        return openNumber(a.row ?? 0)
      case 'play':
        return commands.current.hear?.()
      case 'metronome':
        return commands.current.along?.()
      case 'prev_step':
        return back()
      case 'next_step':
        return next()
      case 'nav_up':
        return openNumber(current.number - 2)
      case 'nav_down':
        return openNumber(current.number)
      case 'pad_hit': {
        const i = a.index ?? 0
        if (i < 8) return openNumber(i)
        return [
          () => commands.current.hear?.(),
          () => commands.current.along?.(),
          () => commands.current.speed?.(-1),
          () => commands.current.speed?.(1),
          back,
          next,
          () => go('#/'),
          openDive,
        ][i - 8]()
      }
    }
  }

  const keys = (e: KeyboardEvent) => {
    lastActive.current = Date.now()
    if (sheet || e.ctrlKey || e.metaKey || e.altKey) return
    const el = e.target as HTMLElement
    if (el.closest('input, textarea, select')) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown') next()
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') back()
    else if (e.key === 'ArrowDown' && dive) {
      e.preventDefault()
      openDive()
    } else if (e.key === ' ' && !el.closest('button, a, summary')) {
      e.preventDefault()
      commands.current.hear?.()
    }
  }

  const keysRef = useRef(keys)
  const turn = useRef({ next, back, enabled: true })
  const fold = () => setSheet(null)
  useLayoutEffect(() => {
    remote.current = control
    keysRef.current = keys
    turn.current = sheet === 'dive' || sheet === 'fingering' || sheet === 'recordings' ? { next: fold, back: fold, enabled: settings.pageKeys } : { next, back, enabled: settings.pageKeys && !sheet }
  })

  useEffect(
    () =>
      onNote((e) => {
        lastActive.current = Date.now()
        if (e.type !== 'on' || !turn.current.enabled) return
        if (e.note === NEXT_KEY) turn.current.next()
        else if (e.note === BACK_KEY) turn.current.back()
      }),
    [onNote],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keysRef.current(e)
    const onPointer = () => {
      lastActive.current = Date.now()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    // Practice time counts itself: a minute is logged only if something was played or pressed in it.
    const timer = window.setInterval(() => {
      if (Date.now() - lastActive.current < 60_000) addMinute()
    }, 60_000)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
      window.clearInterval(timer)
    }
  }, [addMinute])

  // Playing the piano doesn't count as using the computer, so keep the screen on.
  useEffect(() => {
    if (!lesson || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const hold = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (gone) void l.release()
          else lock = l
        },
        () => {},
      )
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [lesson])

  const progress = journey.modules[current.id] ?? emptyProgress()
  const edit = (patch: Partial<typeof progress>) => patchLesson(current.id, () => ({ ...patch, editedAt: new Date().toISOString() }))
  const last = lesson && index === lesson.pages.length - 1
  const after = lesson && LESSONS[lesson.number]

  const nav = (
    <nav className="turn">
      {page?.kind === 'wrap' && lesson?.pages.some(p => p.id === 'record') && (
        <a className="btn" href={`#/module/${lesson.id}/record`}>Record {lesson.name.toLowerCase()}</a>
      )}
      {lesson?.id === 'm3-tr-rec-drums' && page?.kind === 'wrap' && (
        <a className="btn" href={`#/module/${lesson.id}/m3-playback`}>Hear your drums</a>
      )}
      {dive && (
        <button type="button" className="btn deeper" onClick={openDive}>
          Dive deeper
        </button>
      )}
      <button type="button" className="btn" onClick={back}>
        Back
      </button>
      <button type="button" className="btn primary" onClick={next}>
        {last ? (after ? `Next: ${after.name}` : 'Back to the song') : 'Next'}
      </button>
    </nav>
  )
  const props: PageProps = { midi, settings, set, commands, nav, readout, paused: sheet !== null, onDone: () => lesson && page && finishPage(lesson, page) }

  const body = () => {
    if (!lesson || !page) return <Home journey={journey} current={current} onOpen={openLesson} />
    switch (page.kind) {
      case 'listen':
        return <ListenPage key={lesson.id} {...props} lesson={lesson} />
      case 'setup':
        return <SetupPage key={page.id} {...props} step={page.step} />
      case 'zones':
        return <ZonesPage {...props} />
      case 'beat':
        return <BeatPage key={page.id} {...props} beat={page.beat} />
      case 'play':
        return <PlayPage key={page.id} {...props} drill={page.drill} closeFingering={sheet === 'fingering' ? fold : undefined} done={isPageDone(progress, page)} />
      case 'wrap':
        return (
          <WrapPage
            key={lesson.id}
            {...props}
            lesson={lesson}
            progress={progress}
            onFeel={(mastery) => edit({ mastery })}
            onNotes={(notes) => edit({ notes })}
          />
        )
    }
  }

  return (
    <div className={`app ${page ? `on-${page.kind}` : 'on-home'}`}>
      <div className="top">
        {lesson && page ? (
          <>
            <a href="#/" className="up">
              Song map
            </a>
            <ol className="pages" aria-label={`${lesson.name}, page ${index + 1} of ${lesson.pages.length}`}>
              {lesson.pages.map((p, i) => (
                <li key={p.id}>
                  <a
                    href={linkTo(lesson, p)}
                    title={p.title}
                    aria-label={p.title}
                    aria-current={i === index ? 'page' : undefined}
                    className={isPageDone(progress, p) ? 'done' : ''}
                  />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <span className="grow" />
        )}
        {midi.connected ? (
          <span className="status">{settings.pageKeys ? 'Piano connected. Top key turns the page.' : 'Piano connected'}</span>
        ) : (
          <button type="button" className="btn small" onClick={midi.connect}>
            Connect piano
          </button>
        )}
        {page?.kind !== 'play' && (
          <button type="button" className="btn small" aria-haspopup="dialog" onClick={() => {
            commands.current.quiet?.()
            hush()
            setSheet('recordings')
          }}>Recordings</button>
        )}
        {page?.kind === 'play' && (
          <button type="button" className="btn small" aria-haspopup="dialog" onClick={() => {
            commands.current.quiet?.()
            hush()
            setSheet('fingering')
          }}>Fingering</button>
        )}
        <button type="button" className="btn small" onClick={() => setSheet('notes')}>
          Notes
        </button>
        <button type="button" className="btn small" onClick={() => setSheet('settings')}>
          Settings
        </button>
      </div>
      {midi.error && (
        <p className="problem" role="alert">
          {midi.error}
        </p>
      )}
      {body()}
      {sheet === 'recordings' && <Recordings journey={journey} close={fold}
        save={(id, recorded) => patchLesson(id, () => ({ recorded, editedAt: new Date().toISOString() }))} />}
      {sheet === 'notes' && (
        <NotesSheet
          lesson={current}
          progress={progress}
          // The first welcome note describes buttons this version no longer has.
          coachNotes={journey.coachNotes.filter((n) => n.id !== 'welcome-coach' && (n.moduleId === current.id || n.moduleId === 'all'))}
          onChange={edit}
          onCopy={() =>
            navigator.clipboard.writeText(buildAiContext(journey, current.id, page)).then(
              () => true,
              () => false,
            )
          }
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'dive' && dive && page && (
        <DiveSheet
          dive={dive}
          midi={midi}
          hint={connected && settings.pageKeys ? 'The top key closes this.' : null}
          onCopy={() =>
            navigator.clipboard.writeText(buildAiContext(journey, current.id, page, true)).then(
              () => true,
              () => false,
            )
          }
          onClose={fold}
        />
      )}
      {sheet === 'settings' && <SettingsSheet settings={settings} set={set} midi={midi} sync={sync} onClose={() => setSheet(null)} />}
    </div>
  )
}
