import React, { useState } from 'react'
import { Cloud, CloudDownload, CloudUpload, Download, KeyRound, PlusCircle, Upload, X } from 'lucide-react'
import type { GistSyncConfig } from '../types/curriculum'

interface SyncSettingsModalProps {
  open: boolean
  onClose: () => void
  config: GistSyncConfig
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error'
  syncError: string | null
  onSaveConfig: (cfg: GistSyncConfig) => void
  onPullNow: () => Promise<void>
  onPushNow: () => Promise<void>
  onCreateGist: (token: string) => Promise<void>
  onExportJson: () => void
  onImportJson: (jsonText: string) => void
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  open,
  onClose,
  config,
  syncStatus,
  syncError,
  onSaveConfig,
  onPullNow,
  onPushNow,
  onCreateGist,
  onExportJson,
  onImportJson,
}) => {
  const [gistId, setGistId] = useState(config.gistId)
  const [token, setToken] = useState(config.token)
  const [autoSync, setAutoSync] = useState(config.autoSync)
  const [busy, setBusy] = useState(false)

  if (!open) return null

  const handleSave = () => {
    onSaveConfig({
      ...config,
      gistId: gistId.trim(),
      token: token.trim(),
      autoSync,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#0e121c] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">Cloud Sync (Private GitHub Gist) & AI MCP</h2>
              <p className="text-xs text-slate-400">
                Sync progress & notes across devices—and let your AI coach read & reply via MCP.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3.5 text-xs text-cyan-100/90">
            <strong className="text-cyan-300">How Option C works:</strong> Your progress saves instantly to browser{' '}
            <code className="rounded bg-slate-900 px-1">localStorage</code> and syncs to your{' '}
            <strong>private GitHub Gist</strong>. Your GitHub token stays strictly inside your browser (never deployed in code).
            The local <strong>fantom-journey MCP server</strong> reads that exact Gist so you can just hop into chat and ask for help!
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block font-mono text-xs text-slate-400">Private GitHub Gist ID</label>
              <input
                type="text"
                value={gistId}
                onChange={(e) => setGistId(e.target.value)}
                placeholder="e.g. a1b2c3d4e5f6..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 font-mono text-xs text-slate-400">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" /> GitHub Personal Access Token (gist scope only)
              </label>
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_... or github_pat_... (stored only in your browser)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Generate at GitHub → Settings → Developer settings → Personal access tokens (only check <code>gist</code>).
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 text-xs text-slate-300">
              <span>Auto-sync changes to Gist after edits (debounced 2s)</span>
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>
          </div>

          {syncError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{syncError}</div>
          )}

          {/* Sync Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Save Settings
            </button>
            <button
              type="button"
              disabled={busy || !gistId.trim()}
              onClick={async () => {
                handleSave()
                setBusy(true)
                try {
                  await onPullNow()
                } finally {
                  setBusy(false)
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
            >
              <CloudDownload className="h-4 w-4" /> Pull from Gist
            </button>
            <button
              type="button"
              disabled={busy || !gistId.trim() || !token.trim()}
              onClick={async () => {
                handleSave()
                setBusy(true)
                try {
                  await onPushNow()
                } finally {
                  setBusy(false)
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
            >
              <CloudUpload className="h-4 w-4" /> Push to Gist
            </button>
            {!gistId.trim() && token.trim() && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  try {
                    await onCreateGist(token.trim())
                  } finally {
                    setBusy(false)
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
              >
                <PlusCircle className="h-4 w-4" /> Create Private Gist
              </button>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs">
            <span className="font-mono text-slate-500">
              Status: <strong className="text-slate-300 uppercase">{syncStatus}</strong>
              {config.lastSyncedAt ? ` • ${new Date(config.lastSyncedAt).toLocaleTimeString()}` : ''}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-300 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-300 hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" /> Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => {
                      if (typeof reader.result === 'string') onImportJson(reader.result)
                    }
                    reader.readAsText(file)
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
