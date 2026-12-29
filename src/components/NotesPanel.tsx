import React from 'react'
import { Bot, Check, Copy, MessageSquarePlus, NotebookPen, Sparkles } from 'lucide-react'
import type { CoachNote, MasteryLevel, ModuleProgress } from '../types/curriculum'

interface NotesPanelProps {
  moduleTitle: string
  progress: ModuleProgress
  coachNotes: CoachNote[]
  copiedContext: boolean
  onChangeMastery: (level: MasteryLevel) => void
  onChangeNotes: (text: string) => void
  onChangeAiQuestions: (text: string) => void
  onCopyAiContext: () => void
}

const MASTERY_OPTS: { value: MasteryLevel; label: string; style: string }[] = [
  { value: 'new', label: 'To Learn', style: 'border-slate-700 bg-slate-900 text-slate-300' },
  { value: 'practicing', label: 'Practicing', style: 'border-amber-500/60 bg-amber-500/15 text-amber-200' },
  { value: 'solid', label: 'Locked In', style: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200' },
]

export const NotesPanel: React.FC<NotesPanelProps> = ({
  moduleTitle,
  progress,
  coachNotes,
  copiedContext,
  onChangeMastery,
  onChangeNotes,
  onChangeAiQuestions,
  onCopyAiContext,
}) => {
  return (
    <div className="space-y-4">
      {/* Mastery & AI Context Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#10141f] p-4 shadow-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <NotebookPen className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-semibold text-white">Your Progress & Notes</h3>
          </div>
          <button
            type="button"
            onClick={onCopyAiContext}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            {copiedContext ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedContext ? 'Copied Snapshot!' : 'Copy AI Context'}
          </button>
        </div>

        {/* Mastery Pill Toggle */}
        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {MASTERY_OPTS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChangeMastery(opt.value)}
              className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                progress.mastery === opt.value
                  ? `${opt.style} ring-1 ring-white/20`
                  : 'border-slate-800 bg-slate-950/70 text-slate-500 hover:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Personal Practice Notes */}
        <div className="mb-3">
          <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Session Notes ({moduleTitle.slice(0, 26)}…)
          </label>
          <textarea
            rows={4}
            value={progress.notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Jot down patch numbers you picked on your FANTOM (e.g. PR-B 042 JP8 Brass), tricky finger transitions, or slider levels..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/90 p-3 text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-amber-400/70 focus:outline-none"
          />
        </div>

        {/* Questions for AI Coach */}
        <div>
          <label className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-cyan-300/90">
            <MessageSquarePlus className="h-3.5 w-3.5" /> Questions for Your AI Coach (Synced to MCP!)
          </label>
          <textarea
            rows={3}
            value={progress.aiQuestions}
            onChange={(e) => onChangeAiQuestions(e.target.value)}
            placeholder="e.g. 'My Zone 1 ACB bass sounds too muddy on C2—how do I brighten it?' or 'Can you give me an easier left-hand pattern for 1:46?'"
            className="w-full rounded-xl border border-cyan-500/25 bg-slate-950/90 p-3 text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Coach Replies (populated via MCP!) */}
      {coachNotes.length > 0 && (
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/15 p-4">
          <div className="mb-2.5 flex items-center gap-2">
            <Bot className="h-4 w-4 text-emerald-400" />
            <h4 className="font-display text-sm font-semibold text-emerald-200">AI Coach Notes</h4>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
              <Sparkles className="h-2.5 w-2.5" /> Live via MCP
            </span>
          </div>
          <div className="space-y-2">
            {coachNotes.map((cn) => (
              <div key={cn.id} className="rounded-xl border border-emerald-500/20 bg-slate-950/60 p-3 text-xs text-slate-200">
                <p className="leading-relaxed whitespace-pre-wrap">{cn.text}</p>
                <div className="mt-1.5 font-mono text-[10px] text-slate-500">
                  {cn.author} • {new Date(cn.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
