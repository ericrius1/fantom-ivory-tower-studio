import { CURRICULUM_MODULES, SONG_METADATA } from '../data/curriculum'
import type { GistSyncConfig, JourneyState, ModuleProgress } from '../types/curriculum'

const STATE_KEY = 'fantom_ivory_tower_journey_v1'
const GIST_CFG_KEY = 'fantom_ivory_tower_gist_cfg_v1'

export const DEFAULT_GIST_FILENAME = 'fantom-ivory-tower-progress.json'
// Updated once private Gist is created for the user's account
export const DEFAULT_GIST_ID = ''

export function createInitialModuleProgress(): ModuleProgress {
  return {
    mastery: 'new',
    completedCheckpoints: [],
    completedDrills: [],
    notes: '',
    aiQuestions: '',
    practiceMinutes: 0,
  }
}

export function createInitialJourneyState(): JourneyState {
  const modules: Record<string, ModuleProgress> = {}
  for (const mod of CURRICULUM_MODULES) {
    modules[mod.id] = createInitialModuleProgress()
  }
  return {
    version: 1,
    songTitle: SONG_METADATA.title,
    synthModel: SONG_METADATA.synthModel,
    currentModuleId: CURRICULUM_MODULES[0].id,
    updatedAt: new Date().toISOString(),
    modules,
    coachNotes: [
      {
        id: 'welcome-coach',
        moduleId: CURRICULUM_MODULES[0].id,
        author: 'Antigravity Synth Coach',
        createdAt: new Date().toISOString(),
        text: 'Welcome to your FANTOM 6 EX × Ivory Tower Studio! Start by clicking "Connect FANTOM" at the top right, tap [DAW CTRL] on your synth, and try the 5-note C Minor warmup in Wait Mode. Drop any questions in the Notes panel and ask me in chat anytime!',
      },
    ],
    totalPracticeMinutes: 0,
  }
}

export function loadLocalJourney(): JourneyState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return createInitialJourneyState()
    const parsed = JSON.parse(raw) as JourneyState
    const base = createInitialJourneyState()
    return {
      ...base,
      ...parsed,
      modules: {
        ...base.modules,
        ...(parsed.modules || {}),
      },
      coachNotes: Array.isArray(parsed.coachNotes) ? parsed.coachNotes : base.coachNotes,
    }
  } catch {
    return createInitialJourneyState()
  }
}

export function saveLocalJourney(state: JourneyState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota errors
  }
}

export function loadGistConfig(): GistSyncConfig {
  try {
    const raw = localStorage.getItem(GIST_CFG_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GistSyncConfig>
      return {
        gistId: parsed.gistId ?? DEFAULT_GIST_ID,
        token: parsed.token ?? '',
        filename: parsed.filename ?? DEFAULT_GIST_FILENAME,
        autoSync: parsed.autoSync ?? true,
        lastSyncedAt: parsed.lastSyncedAt,
      }
    }
  } catch {
    // ignore
  }
  return {
    gistId: DEFAULT_GIST_ID,
    token: '',
    filename: DEFAULT_GIST_FILENAME,
    autoSync: true,
  }
}

export function saveGistConfig(cfg: GistSyncConfig) {
  try {
    localStorage.setItem(GIST_CFG_KEY, JSON.stringify(cfg))
  } catch {
    // ignore
  }
}

export async function pullJourneyFromGist(cfg: GistSyncConfig): Promise<JourneyState> {
  if (!cfg.gistId.trim()) throw new Error('Missing GitHub Gist ID')
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  }
  if (cfg.token.trim()) {
    headers.Authorization = `Bearer ${cfg.token.trim()}`
  }
  const res = await fetch(`https://api.github.com/gists/${cfg.gistId.trim()}`, { headers })
  if (!res.ok) {
    throw new Error(`GitHub Gist fetch failed (${res.status}): ${await res.text()}`)
  }
  const data = (await res.json()) as {
    files?: Record<string, { content?: string }>
  }
  const file = data.files?.[cfg.filename] || Object.values(data.files || {})[0]
  if (!file?.content) {
    throw new Error(`File "${cfg.filename}" not found in Gist ${cfg.gistId}`)
  }
  const parsed = JSON.parse(file.content) as JourneyState
  const base = createInitialJourneyState()
  return {
    ...base,
    ...parsed,
    modules: { ...base.modules, ...(parsed.modules || {}) },
    coachNotes: Array.isArray(parsed.coachNotes) ? parsed.coachNotes : base.coachNotes,
  }
}

export async function pushJourneyToGist(cfg: GistSyncConfig, state: JourneyState): Promise<void> {
  if (!cfg.gistId.trim()) throw new Error('Missing GitHub Gist ID')
  if (!cfg.token.trim()) throw new Error('Missing GitHub Personal Access Token (gist scope)')
  const res = await fetch(`https://api.github.com/gists/${cfg.gistId.trim()}`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      files: {
        [cfg.filename || DEFAULT_GIST_FILENAME]: {
          content: JSON.stringify(state, null, 2),
        },
      },
    }),
  })
  if (!res.ok) {
    throw new Error(`GitHub Gist push failed (${res.status}): ${await res.text()}`)
  }
}

export async function createNewPrivateGist(token: string, state: JourneyState): Promise<string> {
  if (!token.trim()) throw new Error('Provide a GitHub token with "gist" scope first')
  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: 'Roland FANTOM 6 EX × The Ivory Tower — Personal Practice Journey & Notes',
      public: false,
      files: {
        [DEFAULT_GIST_FILENAME]: {
          content: JSON.stringify(state, null, 2),
        },
      },
    }),
  })
  if (!res.ok) {
    throw new Error(`Create Gist failed (${res.status}): ${await res.text()}`)
  }
  const data = (await res.json()) as { id: string }
  return data.id
}

export function buildAiContextSnapshot(state: JourneyState, currentModuleId: string): string {
  const mod = CURRICULUM_MODULES.find((m) => m.id === currentModuleId) || CURRICULUM_MODULES[0]
  const mp = state.modules[mod.id] || createInitialModuleProgress()
  const totalCheckpoints = CURRICULUM_MODULES.reduce((acc, m) => acc + m.checkpointChecklist.length, 0)
  const doneCheckpoints = CURRICULUM_MODULES.reduce(
    (acc, m) => acc + (state.modules[m.id]?.completedCheckpoints.length || 0),
    0,
  )

  const lines = [
    `### FANTOM 6 EX × The Ivory Tower — Current Practice Context`,
    `- **Current Module:** Module ${mod.number}: ${mod.title} (${mod.timestampLabel}, ${mod.keySignature}, ${mod.bpm} BPM)`,
    `- **Module Mastery:** ${mp.mastery.toUpperCase()} | Checkpoints: ${mp.completedCheckpoints.length}/${mod.checkpointChecklist.length} | Drills: ${mp.completedDrills.length}/${mod.drills.length}`,
    `- **Overall Journey:** ${doneCheckpoints}/${totalCheckpoints} checkpoints done | ${state.totalPracticeMinutes} min logged`,
    `- **URL:** ${window.location.href}`,
    '',
    `**Completed in this module:**`,
    ...(mp.completedCheckpoints.length
      ? mod.checkpointChecklist
          .filter((c) => mp.completedCheckpoints.includes(c.id))
          .map((c) => `- [x] ${c.text}`)
      : ['- (none yet)']),
    '',
    `**Still to do in this module:**`,
    ...(mod.checkpointChecklist
      .filter((c) => !mp.completedCheckpoints.includes(c.id))
      .map((c) => `- [ ] ${c.text}`)),
  ]

  if (mp.notes.trim()) {
    lines.push('', `**My Practice Notes:**`, mp.notes.trim())
  }
  if (mp.aiQuestions.trim()) {
    lines.push('', `**My Questions for You:**`, mp.aiQuestions.trim())
  }
  return lines.join('\n')
}
