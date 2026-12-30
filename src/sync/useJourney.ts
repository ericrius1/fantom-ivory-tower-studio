import { useCallback, useEffect, useRef, useState } from 'react'
import { LESSONS } from '../data/curriculum'
import type { GistSyncConfig, JourneyState, Lesson, ModuleProgress, Page } from '../types/curriculum'
import {
  createGist,
  emptyProgress,
  isPageDone,
  loadGistConfig,
  loadLocalJourney,
  mergeJourney,
  parseJourney,
  pullJourney,
  pushJourney,
  saveGistConfig,
  saveLocalJourney,
} from './progressStore'

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'error'

export function useJourney() {
  const [journey, setJourney] = useState(loadLocalJourney)
  const [config, setConfig] = useState(loadGistConfig)
  const [status, setStatus] = useState<SyncStatus>('off')
  const [error, setError] = useState<string | null>(null)
  const [edits, setEdits] = useState(0)

  const journeyRef = useRef(journey)
  const configRef = useRef(config)
  configRef.current = config

  const commit = useCallback((next: JourneyState) => {
    journeyRef.current = next
    saveLocalJourney(next)
    setJourney(next)
  }, [])

  const update = useCallback(
    (fn: (prev: JourneyState) => JourneyState) => {
      commit({ ...fn(journeyRef.current), updatedAt: new Date().toISOString() })
      setEdits((n) => n + 1)
    },
    [commit],
  )

  const patchLesson = useCallback(
    (id: string, patch: (m: ModuleProgress) => Partial<ModuleProgress>) =>
      update((prev) => {
        const m = prev.modules[id] ?? emptyProgress()
        return { ...prev, modules: { ...prev.modules, [id]: { ...m, ...patch(m) } } }
      }),
    [update],
  )

  /** Always reads before writing, so a coach note left meanwhile isn't overwritten. */
  const sync = useCallback(
    async (cfg: GistSyncConfig = configRef.current) => {
      if (!cfg.gistId.trim()) return
      setStatus('syncing')
      setError(null)
      try {
        const remote = await pullJourney(cfg)
        commit(mergeJourney(journeyRef.current, remote))
        if (cfg.token.trim()) await pushJourney(cfg, journeyRef.current)
        const next = { ...cfg, lastSyncedAt: new Date().toISOString() }
        saveGistConfig(next)
        setConfig(next)
        setStatus('synced')
      } catch (e) {
        setStatus('error')
        setError((e as Error).message)
      }
    },
    [commit],
  )

  // Once on load, then whenever you come back to the page after a while.
  useEffect(() => {
    let last = Date.now()
    void sync()
    const onShow = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 120_000) return
      last = Date.now()
      void sync()
    }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [sync])

  useEffect(() => {
    if (!edits || !configRef.current.autoSync || !configRef.current.token.trim()) return
    const t = window.setTimeout(() => void sync(), 2500)
    return () => window.clearTimeout(t)
  }, [edits, sync])

  const visitPage = useCallback(
    (lesson: Lesson, page: Page) =>
      update((prev) => {
        const m = prev.modules[lesson.id] ?? emptyProgress()
        return {
          ...prev,
          currentModuleId: lesson.id,
          currentPage: { id: page.id, title: page.title, number: lesson.pages.indexOf(page) + 1, of: lesson.pages.length },
          modules: { ...prev.modules, [lesson.id]: { ...m, lastPage: page.id } },
        }
      }),
    [update],
  )

  const finishPage = useCallback(
    (lesson: Lesson, page: Page) => {
      if (isPageDone(journeyRef.current.modules[lesson.id], page)) return
      patchLesson(lesson.id, (m) => ({
        donePages: [...(m.donePages ?? []), page.id],
        completedDrills: page.kind === 'play' ? [...m.completedDrills, page.id] : m.completedDrills,
        completedCheckpoints:
          page.check && !m.completedCheckpoints.includes(page.check) ? [...m.completedCheckpoints, page.check] : m.completedCheckpoints,
        mastery: m.mastery === 'new' ? 'practicing' : m.mastery,
        lastPracticedAt: new Date().toISOString(),
      }))
    },
    [patchLesson],
  )

  const addMinute = useCallback(
    () =>
      update((prev) => {
        const id = prev.currentModuleId
        const m = prev.modules[id] ?? emptyProgress()
        return {
          ...prev,
          totalPracticeMinutes: (prev.totalPracticeMinutes || 0) + 1,
          modules: { ...prev.modules, [id]: { ...m, practiceMinutes: m.practiceMinutes + 1 } },
        }
      }),
    [update],
  )

  return {
    journey,
    config,
    status,
    error,
    sync,
    patchLesson,
    visitPage,
    finishPage,
    addMinute,
    saveConfig: useCallback((cfg: GistSyncConfig) => {
      saveGistConfig(cfg)
      setConfig(cfg)
    }, []),
    newGist: useCallback(
      async (cfg: GistSyncConfig) => {
        setStatus('syncing')
        setError(null)
        try {
          const gistId = await createGist(cfg, journeyRef.current)
          await sync({ ...cfg, gistId })
        } catch (e) {
          setStatus('error')
          setError((e as Error).message)
        }
      },
      [sync],
    ),
    importText: useCallback((text: string) => commit(mergeJourney(journeyRef.current, parseJourney(text))), [commit]),
  }
}

export type Journey = ReturnType<typeof useJourney>

/** Share of the lesson done. "I've got it" covers the practice, but a part is only finished once it's recorded. */
export function lessonProgress(m: ModuleProgress | undefined, lesson: Lesson): number {
  const done = lesson.pages.filter((p) => isPageDone(m, p) || (m?.mastery === 'solid' && !p.records))
  return done.length / lesson.pages.length
}

export function resumePage(m: ModuleProgress | undefined, lesson: Lesson): Page {
  return lesson.pages.find((p) => p.id === m?.lastPage) ?? lesson.pages[0]
}

export const findLesson = (id: string | undefined) => LESSONS.find((l) => l.id === id)
