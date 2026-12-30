#!/usr/bin/env node
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

const execFileAsync = promisify(execFile)

const GIST_ID = process.env.FANTOM_GIST_ID || ''
const GIST_FILENAME = process.env.FANTOM_GIST_FILENAME || 'fantom-ivory-tower-progress.json'
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || ''

const MODULE_META = {
  'm1-studio-launch': { num: 1, title: 'Set up', ts: '0:00 Setup' },
  'm2-night-hob-ostinato': { num: 2, title: 'Strings', ts: '0:00 – 0:32' },
  'm3-tr-rec-drums': { num: 3, title: 'Drums', ts: '0:32 – 1:10' },
  'm4-acb-bass-filter': { num: 4, title: 'Bass', ts: '0:16 – 1:46' },
  'm5-ivory-chords-layers': { num: 5, title: 'Chords', ts: '1:02 – 1:46' },
  'm6-soaring-melody': { num: 6, title: 'Melody', ts: '1:10 – 1:46' },
  'm7-climax-modulation': { num: 7, title: 'Finale', ts: '1:46 – 2:30' },
  'm8-full-performance': { num: 8, title: 'Whole song', ts: '0:00 – 2:30' },
}

async function resolveToken() {
  if (GITHUB_TOKEN) return GITHUB_TOKEN
  const { stdout } = await execFileAsync('gh', ['auth', 'token'])
  return stdout.trim()
}

/** Parts saved on the FANTOM, part name to the box it's kept in. A part is only finished once it's here. */
const kept = (mp) => Object.fromEntries(Object.entries(mp.recorded || {}).filter(([, box]) => box))

async function fetchJourneyState(gistIdOverride) {
  const id = (gistIdOverride || GIST_ID).trim()
  if (!id) throw new Error('FANTOM_GIST_ID environment variable (or gistId argument) is required')
  const token = await resolveToken()
  const res = await fetch(`https://api.github.com/gists/${id}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
    },
  })
  if (!res.ok) {
    throw new Error(`GitHub Gist fetch failed (${res.status}): ${await res.text()}`)
  }
  const data = await res.json()
  const file = data.files?.[GIST_FILENAME] || Object.values(data.files || {})[0]
  if (!file?.content) {
    throw new Error(`Progress file "${GIST_FILENAME}" not found inside Gist ${id}`)
  }
  return { id, state: JSON.parse(file.content) }
}

async function saveJourneyState(gistId, state) {
  const token = await resolveToken()
  state.updatedAt = new Date().toISOString()
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(state, null, 2),
        },
      },
    }),
  })
  if (!res.ok) {
    throw new Error(`GitHub Gist update failed (${res.status}): ${await res.text()}`)
  }
}

const server = new Server(
  { name: 'fantom-journey-mcp', version: '1.0.0' },
  { capabilities: { tools: {} } },
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'get_journey_status',
      description:
        'Read the user’s live Roland FANTOM 6 EX × The Ivory Tower learning progress, current module, mastery levels, practice notes, and open questions from their private GitHub Gist.',
      inputSchema: {
        type: 'object',
        properties: {
          gistId: { type: 'string', description: 'Optional Gist ID override (defaults to FANTOM_GIST_ID env var)' },
        },
      },
    },
    {
      name: 'get_module_notes',
      description:
        'Get detailed notes, open AI questions, completed checkpoints, and drills for a specific module (e.g. m1-studio-launch through m8-full-performance).',
      inputSchema: {
        type: 'object',
        properties: {
          moduleId: { type: 'string', description: 'Module ID (omit to inspect the current active module)' },
          gistId: { type: 'string', description: 'Optional Gist ID override' },
        },
      },
    },
    {
      name: 'add_coach_note',
      description:
        'Write a helpful coaching reply, practice tip, or custom drill suggestion directly into the user’s web app module card (saved to their private Gist).',
      inputSchema: {
        type: 'object',
        properties: {
          moduleId: { type: 'string', description: 'Target module ID (or "all", or omit for current module)' },
          text: { type: 'string', description: 'Coaching note or answer text to display in the web app' },
          author: { type: 'string', description: 'Optional author label (defaults to Coach)' },
          gistId: { type: 'string', description: 'Optional Gist ID override' },
        },
        required: ['text'],
      },
    },
    {
      name: 'set_current_module',
      description: 'Update the user’s bookmarked active module ID in their synced journey state.',
      inputSchema: {
        type: 'object',
        properties: {
          moduleId: { type: 'string', description: 'One of m1-studio-launch .. m8-full-performance' },
          gistId: { type: 'string', description: 'Optional Gist ID override' },
        },
        required: ['moduleId'],
      },
    },
  ],
}))

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params

  try {
    if (name === 'get_journey_status') {
      const { id, state } = await fetchJourneyState(args.gistId)
      const curId = state.currentModuleId || 'm1-studio-launch'
      const curMeta = MODULE_META[curId] || { num: 1, title: curId, ts: '' }
      const curMod = state.modules?.[curId] || {}

      const moduleSummaries = Object.entries(MODULE_META).map(([modId, meta]) => {
        const mp = state.modules?.[modId] || {}
        return {
          moduleId: modId,
          number: meta.num,
          title: meta.title,
          mastery: mp.mastery || 'new',
          completedCheckpoints: (mp.completedCheckpoints || []).length,
          completedDrills: (mp.completedDrills || []).length,
          recordedOnFantom: kept(mp),
          hasNotes: Boolean(mp.notes && mp.notes.trim()),
          openQuestion: mp.aiQuestions?.trim() || null,
        }
      })

      const openQuestions = moduleSummaries
        .filter((m) => m.openQuestion)
        .map((m) => ({ moduleId: m.moduleId, title: m.title, question: m.openQuestion }))

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                gistId: id,
                songTitle: state.songTitle,
                synthModel: state.synthModel,
                updatedAt: state.updatedAt,
                totalPracticeMinutes: state.totalPracticeMinutes || 0,
                currentModule: {
                  moduleId: curId,
                  ...curMeta,
                  page: state.currentPage ?? null,
                  pagesDone: curMod.donePages || [],
                  recordedOnFantom: kept(curMod),
                  deeperSectionsOpened: curMod.dives || [],
                  mastery: curMod.mastery || 'new',
                  completedCheckpoints: curMod.completedCheckpoints || [],
                  completedDrills: curMod.completedDrills || [],
                  notes: curMod.notes || '',
                  aiQuestions: curMod.aiQuestions || '',
                },
                openQuestionsAcrossAllModules: openQuestions,
                modules: moduleSummaries,
              },
              null,
              2,
            ),
          },
        ],
      }
    }

    if (name === 'get_module_notes') {
      const { state } = await fetchJourneyState(args.gistId)
      const targetId = args.moduleId || state.currentModuleId || 'm1-studio-launch'
      const mp = state.modules?.[targetId] || {}
      const coachNotes = (state.coachNotes || []).filter((c) => c.moduleId === targetId || c.moduleId === 'all')
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                moduleId: targetId,
                meta: MODULE_META[targetId] || null,
                progress: mp,
                coachNotes,
              },
              null,
              2,
            ),
          },
        ],
      }
    }

    if (name === 'add_coach_note') {
      const { id, state } = await fetchJourneyState(args.gistId)
      const targetId = args.moduleId || state.currentModuleId || 'm1-studio-launch'
      const note = {
        id: `coach-${Date.now()}`,
        moduleId: targetId,
        author: args.author || 'Coach',
        createdAt: new Date().toISOString(),
        text: String(args.text),
      }
      state.coachNotes = [note, ...(state.coachNotes || [])]
      await saveJourneyState(id, state)
      return {
        content: [{ type: 'text', text: `Added coach note to ${targetId} in Gist ${id}.` }],
      }
    }

    if (name === 'set_current_module') {
      const { id, state } = await fetchJourneyState(args.gistId)
      if (!MODULE_META[args.moduleId]) {
        throw new Error(`Unknown moduleId "${args.moduleId}". Valid: ${Object.keys(MODULE_META).join(', ')}`)
      }
      state.currentModuleId = args.moduleId
      await saveJourneyState(id, state)
      return {
        content: [{ type: 'text', text: `Updated active module to ${args.moduleId} in Gist ${id}.` }],
      }
    }

    throw new Error(`Unknown tool: ${name}`)
  } catch (err) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
    }
  }
})

const transport = new StdioServerTransport()
await server.connect(transport)
