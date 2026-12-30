import { LESSONS, partsOf, SONG } from '../data/curriculum'
import { diveFor } from '../data/dives'
import type { CoachNote, GistSyncConfig, JourneyState, Lesson, ModuleProgress, Page } from '../types/curriculum'

const STATE_KEY = 'fantom_ivory_tower_journey_v1'
const GIST_CFG_KEY = 'fantom_ivory_tower_gist_cfg_v1'
export const DEFAULT_GIST_FILENAME = 'fantom-ivory-tower-progress.json'

export const emptyProgress = (): ModuleProgress => ({
  mastery: 'new',
  completedCheckpoints: [],
  completedDrills: [],
  donePages: [],
  notes: '',
  aiQuestions: '',
  practiceMinutes: 0,
})

const emptyJourney = (): JourneyState => ({
  version: 1,
  songTitle: SONG.title,
  synthModel: SONG.synth,
  currentModuleId: LESSONS[0].id,
  // Older than anything saved, so a new device never outranks real progress.
  updatedAt: new Date(0).toISOString(),
  modules: Object.fromEntries(LESSONS.map((l) => [l.id, emptyProgress()])),
  coachNotes: [],
  totalPracticeMinutes: 0,
})

function normalise(raw: Partial<JourneyState>): JourneyState {
  const base = emptyJourney()
  const modules = { ...base.modules }
  for (const [id, m] of Object.entries(raw.modules ?? {})) modules[id] = { ...emptyProgress(), ...m }
  return { ...base, ...raw, modules, coachNotes: Array.isArray(raw.coachNotes) ? raw.coachNotes : [] }
}

export function loadLocalJourney(): JourneyState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    return raw ? normalise(JSON.parse(raw)) : emptyJourney()
  } catch {
    return emptyJourney()
  }
}

export function saveLocalJourney(state: JourneyState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    // Storage is full or blocked. Practice still works for this visit.
  }
}

export const parseJourney = (text: string): JourneyState => {
  const raw = JSON.parse(text)
  if (!raw || typeof raw !== 'object' || typeof raw.modules !== 'object') throw new Error('That isn’t a progress file.')
  return normalise(raw)
}

/** A page that saves parts is done only when you've said where each one is kept, never just by turning past it. */
export const isPageDone = (m: ModuleProgress | undefined, page: Page) =>
  page.records
    ? page.records.every((key) => m?.recorded?.[key])
    : Boolean(m && (m.donePages?.includes(page.id) || m.completedDrills.includes(page.id)))

/** Whether a lesson's part is saved on the FANTOM, or null for a lesson that records nothing. */
export function isRecorded(m: ModuleProgress | undefined, lesson: Lesson): boolean | null {
  const pages = lesson.pages.filter((p) => p.records)
  return pages.length ? pages.every((p) => isPageDone(m, p)) : null
}

const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
const time = (iso?: string) => Date.parse(iso ?? '') || 0

function mergeModule(a: ModuleProgress, b: ModuleProgress): ModuleProgress {
  // Notes come from whichever side was edited last. With no edit time on either
  // side, keep the one that has something in it.
  const newer = time(a.editedAt) >= time(b.editedAt) ? a : b
  const older = newer === a ? b : a
  const text = (k: 'notes' | 'aiQuestions') => (newer.editedAt ? newer[k] : newer[k] || older[k])
  const rank = { new: 0, practicing: 1, solid: 2 }
  return {
    ...older,
    ...newer,
    recorded: { ...older.recorded, ...newer.recorded },
    notes: text('notes'),
    aiQuestions: text('aiQuestions'),
    mastery: newer.editedAt || rank[newer.mastery] >= rank[older.mastery] ? newer.mastery : older.mastery,
    completedCheckpoints: union(a.completedCheckpoints, b.completedCheckpoints),
    completedDrills: union(a.completedDrills, b.completedDrills),
    donePages: union(a.donePages, b.donePages),
    dives: union(a.dives, b.dives),
    practiceMinutes: Math.max(a.practiceMinutes, b.practiceMinutes),
  }
}

/** Combine two copies without losing work from either. */
export function mergeJourney(a: JourneyState, b: JourneyState): JourneyState {
  const newer = time(a.updatedAt) >= time(b.updatedAt) ? a : b
  const older = newer === a ? b : a
  const modules: JourneyState['modules'] = {}
  for (const id of union(Object.keys(a.modules), Object.keys(b.modules))) {
    modules[id] = mergeModule(a.modules[id] ?? emptyProgress(), b.modules[id] ?? emptyProgress())
  }
  const notes = new Map<string, CoachNote>()
  for (const n of [...a.coachNotes, ...b.coachNotes]) notes.set(n.id, n)
  return {
    ...older,
    ...newer,
    modules,
    coachNotes: [...notes.values()].sort((x, y) => time(y.createdAt) - time(x.createdAt)),
    totalPracticeMinutes: Math.max(a.totalPracticeMinutes || 0, b.totalPracticeMinutes || 0),
  }
}

export function loadGistConfig(): GistSyncConfig {
  let saved: Partial<GistSyncConfig> = {}
  try {
    saved = JSON.parse(localStorage.getItem(GIST_CFG_KEY) ?? '{}')
  } catch {
    // Unreadable settings are treated as no settings.
  }
  const cfg = { gistId: '', token: '', filename: DEFAULT_GIST_FILENAME, autoSync: true, ...saved }
  const fromUrl = new URLSearchParams(window.location.search).get('gist')
  if (fromUrl && !cfg.gistId) {
    cfg.gistId = fromUrl
    saveGistConfig(cfg)
  }
  return cfg
}

export function saveGistConfig(cfg: GistSyncConfig) {
  try {
    localStorage.setItem(GIST_CFG_KEY, JSON.stringify(cfg))
  } catch {
    // See saveLocalJourney.
  }
}

async function github(path: string, token: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com/${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token.trim() ? { Authorization: `Bearer ${token.trim()}` } : {}),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  if (res.status === 401) throw new Error('GitHub didn’t accept the token.')
  if (res.status === 403 || res.status === 429) throw new Error('GitHub refused the request. The token may lack the gist scope, or it’s busy.')
  if (res.status === 404) throw new Error('GitHub can’t find that gist.')
  if (!res.ok) throw new Error(`GitHub returned an error (${res.status}).`)
  return res.json()
}

export async function pullJourney(cfg: GistSyncConfig): Promise<JourneyState> {
  const data = (await github(`gists/${cfg.gistId.trim()}`, cfg.token)) as { files?: Record<string, { content?: string }> }
  const file = data.files?.[cfg.filename] ?? Object.values(data.files ?? {})[0]
  if (!file?.content) throw new Error('That gist has no progress file in it.')
  return parseJourney(file.content)
}

const fileBody = (cfg: GistSyncConfig, state: JourneyState) => ({
  files: { [cfg.filename || DEFAULT_GIST_FILENAME]: { content: JSON.stringify(state, null, 2) } },
})

export const pushJourney = (cfg: GistSyncConfig, state: JourneyState) =>
  github(`gists/${cfg.gistId.trim()}`, cfg.token, { method: 'PATCH', body: JSON.stringify(fileBody(cfg, state)) })

export async function createGist(cfg: GistSyncConfig, state: JourneyState): Promise<string> {
  const body = { description: 'Ivory Tower practice progress', public: false, ...fileBody(cfg, state) }
  const data = (await github('gists', cfg.token, { method: 'POST', body: JSON.stringify(body) })) as { id: string }
  return data.id
}

export function buildAiContext(state: JourneyState, lessonId: string, page?: Page, reading = false): string {
  const lesson = LESSONS.find((l) => l.id === lessonId) ?? LESSONS[0]
  const m = state.modules[lesson.id] ?? emptyProgress()
  const tick = (id: string) => (m.completedCheckpoints.includes(id) ? 'x' : ' ')
  const lines = [
    `I'm learning ${SONG.title} by ${SONG.artist} on a ${SONG.synth}.`,
    `Lesson ${lesson.number} of ${LESSONS.length}: ${lesson.name}${page ? `, on "${page.title}" (${lesson.pages.indexOf(page) + 1} of ${lesson.pages.length})` : ''}`,
    `Practised for ${state.totalPracticeMinutes} minutes in total.`,
    '',
    ...recordedSoFar(state),
    '',
    ...lesson.checkpoints.map((c) => `- [${tick(c.id)}] ${c.text}`),
  ]
  if (page?.kind === 'setup') lines.push('', 'The step in front of me:', ...page.step.actions.map((a, i) => `${i + 1}. ${a}`))
  if (page?.kind === 'play') lines.push('', `The notes in front of me: ${page.drill.steps.map((x) => x.name).join(', ')}`)
  const dive = reading && page && diveFor(lesson.id, page.id)
  if (dive) {
    lines.push('', `I'm reading the deeper section, "${dive.title}":`)
    for (const p of dive.parts) lines.push(`- ${p.heading}: ${p.text.join(' ').replace(/\*\*/g, '')}`)
  }
  if (m.notes.trim()) lines.push('', 'My notes:', m.notes.trim())
  if (m.aiQuestions.trim()) lines.push('', 'My question:', m.aiQuestions.trim())
  return lines.join('\n')
}

function recordedSoFar(state: JourneyState): string[] {
  const kept: string[] = []
  const missing: string[] = []
  for (const l of LESSONS) {
    for (const p of partsOf(l)) {
      const box = state.modules[l.id]?.recorded?.[p.key]
      const name = p.key === 'song' ? 'the whole song' : p.name
      if (box) kept.push(p.key === 'song' ? name : `${name} in ${box}`)
      else if (!p.optional) missing.push(name)
    }
  }
  return [`Recorded on the FANTOM: ${kept.join(', ') || 'nothing yet'}.`, ...(missing.length ? [`Not recorded yet: ${missing.join(', ')}.`] : [])]
}
