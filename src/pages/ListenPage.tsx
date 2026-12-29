import { useEffect, useRef, useState } from 'react'
import { Icon, Music } from '../components/Text'
import { clock, SONG } from '../data/curriculum'
import type { Lesson } from '../types/curriculum'
import type { PageProps } from './context'

interface YtPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(sec: number, allow: boolean): void
  getCurrentTime(): number
  setPlaybackRate(rate: number): void
  destroy(): void
}
interface YtApi {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      host?: string
      playerVars?: Record<string, string | number>
      events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: () => void }
    },
  ) => YtPlayer
}

let api: Promise<YtApi> | null = null
function loadApi(): Promise<YtApi> {
  api ??= new Promise((resolve, reject) => {
    const w = window as unknown as { YT?: YtApi; onYouTubeIframeAPIReady?: () => void }
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!)
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    tag.onerror = () => {
      api = null
      reject(new Error('offline'))
    }
    document.head.append(tag)
  })
  return api
}

const PLAYING = 1

export function ListenPage({ lesson, commands, nav, readout }: PageProps & { lesson: Lesson }) {
  const mount = useRef<HTMLDivElement>(null)
  const player = useRef<YtPlayer | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const [now, setNow] = useState(lesson.from)
  const { from, to } = lesson

  useEffect(() => readout('LISTEN', lesson.bpm), [lesson.bpm, readout])

  useEffect(() => {
    let gone = false
    let made: YtPlayer | null = null
    loadApi()
      .then((yt) => {
        if (gone || !mount.current) return
        // The API swaps this element for an iframe, so give it one React doesn't own.
        const el = mount.current.appendChild(document.createElement('div'))
        made = new yt.Player(el, {
          videoId: SONG.youtubeId,
          playerVars: { start: from, rel: 0, playsinline: 1 },
          events: {
            onReady: () => {
              if (gone) return
              player.current = made
              setState('ready')
            },
            onStateChange: (e) => setPlaying(e.data === PLAYING),
            onError: () => setState('failed'),
          },
        })
      })
      .catch(() => !gone && setState('failed'))
    return () => {
      gone = true
      player.current = null
      made?.destroy()
      // eslint-disable-next-line react-hooks/exhaustive-deps
      mount.current?.replaceChildren()
    }
  }, [from])

  useEffect(() => {
    if (!playing) return
    const t = window.setInterval(() => {
      const p = player.current
      if (!p) return
      const sec = p.getCurrentTime()
      setNow(sec)
      if (sec >= to) p.seekTo(from, true)
    }, 200)
    return () => window.clearInterval(t)
  }, [playing, from, to])

  const toggle = () => {
    const p = player.current
    if (!p) return
    if (playing) return p.pauseVideo()
    const sec = p.getCurrentTime()
    if (sec < from || sec >= to) p.seekTo(from, true)
    p.playVideo()
  }
  const setRate = (half: boolean) => {
    setSlow(half)
    player.current?.setPlaybackRate(half ? 0.5 : 1)
  }

  useEffect(() => {
    commands.current = { hear: toggle, along: toggle, speed: (d) => setRate(d < 0), quiet: () => player.current?.pauseVideo?.() }
    return () => {
      commands.current = {}
    }
  })

  const shown = Math.min(to, Math.max(from, now))
  return (
    <>
      <main className="stage listen">
        <section>
          <p className="label">Lesson {lesson.number}</p>
          <h1>{lesson.name}</h1>
          <p className="lead">
            <Music>{lesson.intro}</Music>
          </p>
          <p className="listen-for">
            <b>Listen for</b> <Music>{lesson.listenFor}</Music>
          </p>
        </section>
        <figure>
          <div className="video" ref={mount}>
            {state === 'failed' && (
              <p>
                The video didn’t load.{' '}
                <a href={`https://www.youtube.com/watch?v=${SONG.youtubeId}&t=${from}s`} target="_blank" rel="noreferrer">
                  Open it on YouTube
                </a>
              </p>
            )}
          </div>
          <figcaption>
            <span className="track">
              <i style={{ width: `${((shown - from) / (to - from)) * 100}%` }} />
            </span>
            <span>
              {clock(shown)} <small>of {clock(from)} to {clock(to)}</small>
            </span>
          </figcaption>
        </figure>
      </main>
      <div className="actions">
        <button type="button" className="btn" aria-pressed={playing} disabled={state !== 'ready'} onClick={toggle}>
          <Icon name={playing ? 'stop' : 'play'} />
          {playing ? 'Pause' : 'Play this part'}
        </button>
        <button type="button" className="btn" aria-pressed={slow} disabled={state !== 'ready'} onClick={() => setRate(!slow)}>
          Half speed
        </button>
        {nav}
      </div>
    </>
  )
}
