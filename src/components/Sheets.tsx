import { type ReactNode, useEffect, useRef, useState } from 'react'
import { canSpeak } from '../audio/speech'
import type { Settings } from '../pages/context'
import { FANTOM_PALETTE_SWATCHES } from '../midi/fantomProtocol'
import type { useFantomMidi } from '../midi/useFantomMidi'
import type { Journey } from '../sync/useJourney'
import type { CoachNote, Lesson, ModuleProgress } from '../types/curriculum'

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      <div className="sheet-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="btn small" onClick={() => ref.current?.close()}>
            Close
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function NotesSheet({
  lesson,
  progress,
  coachNotes,
  onChange,
  onCopy,
  onClose,
}: {
  lesson: Lesson
  progress: ModuleProgress
  coachNotes: CoachNote[]
  onChange: (patch: Partial<ModuleProgress>) => void
  onCopy: () => Promise<boolean>
  onClose: () => void
}) {
  const [copied, setCopied] = useState<boolean | null>(null)
  return (
    <Sheet title={`${lesson.name} notes`} onClose={onClose}>
      {coachNotes.map((n) => (
        <article key={n.id} className="coach">
          <p>{n.text}</p>
          <small>From your coach, {new Date(n.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</small>
        </article>
      ))}
      <label className="field">
        Your notes
        <textarea
          rows={6}
          value={progress.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="The bass sound I picked, slider levels, a tricky change"
        />
      </label>
      <label className="field">
        A question for your coach
        <textarea
          rows={4}
          value={progress.aiQuestions}
          onChange={(e) => onChange({ aiQuestions: e.target.value })}
          placeholder="Why does my bass sound muddy on low C?"
        />
      </label>
      <button type="button" className="btn" onClick={async () => setCopied(await onCopy())}>
        {copied ? 'Copied' : 'Copy where I am'}
      </button>
      <p className="note">
        {copied === false ? 'The browser blocked copying. Click the page, then try again.' : 'Copies your lesson, page, notes and question, ready to paste into a chat.'}
      </p>
    </Sheet>
  )
}

const PAD_MAP = ['1 to 8: open a lesson', '9: hear it', '10: play along', '11: slower', '12: faster', '13: back', '14: next', '15: song map', '16: refresh the FANTOM’s screen']

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
          {text}
        </button>
      ))}
    </fieldset>
  )
}

export function SettingsSheet({
  settings,
  set,
  midi,
  sync,
  onClose,
}: {
  settings: Settings
  set: (patch: Partial<Settings>) => void
  midi: ReturnType<typeof useFantomMidi>
  sync: Journey
  onClose: () => void
}) {
  const [cfg, setCfg] = useState(sync.config)
  const [fileError, setFileError] = useState<string | null>(null)
  const [zone, setZone] = useState(1)
  const [text, setText] = useState('IVORY')

  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(sync.journey, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'ivory-tower-progress.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
      <Choice
        label="Colours"
        value={settings.theme}
        options={[
          ['auto', 'Match device'],
          ['light', 'Day'],
          ['dark', 'Night'],
        ]}
        onPick={(theme) => set({ theme })}
      />
      {canSpeak && (
        <Choice
          label="Read each note and step aloud"
          value={settings.readAloud ? 'on' : 'off'}
          options={[
            ['off', 'Off'],
            ['on', 'On'],
          ]}
          onPick={(v) => set({ readAloud: v === 'on' })}
        />
      )}
      <Choice
        label="Turn pages with the top two white keys"
        value={settings.pageKeys ? 'on' : 'off'}
        options={[
          ['on', 'On'],
          ['off', 'Off'],
        ]}
        onPick={(v) => set({ pageKeys: v === 'on' })}
      />
      <Choice
        label="Hear it through"
        value={settings.soundOnFantom ? 'fantom' : 'pc'}
        options={[
          ['pc', 'This device'],
          ['fantom', 'The FANTOM'],
        ]}
        onPick={(v) => set({ soundOnFantom: v === 'fantom' })}
      />

      <h3>The FANTOM as a remote</h3>
      <p>With DAW CTRL on, its left and right buttons turn pages, up and down change lesson, and the pads do this:</p>
      <ul className="padmap">
        {PAD_MAP.map((p) => (
          <li key={p}>Pad{p.startsWith('1 ') ? 's' : ''} {p}</li>
        ))}
      </ul>

      <h3>Sync and coaching</h3>
      <p>Progress is always saved on this device. Add a GitHub token with the gist scope and it also syncs between devices, and your coach can see where you are.</p>
      <label className="field">
        Gist ID
        <input value={cfg.gistId} onChange={(e) => setCfg({ ...cfg, gistId: e.target.value.trim() })} autoComplete="off" spellCheck={false} />
      </label>
      <label className="field">
        GitHub token, kept only in this browser
        <input type="password" value={cfg.token} onChange={(e) => setCfg({ ...cfg, token: e.target.value.trim() })} autoComplete="off" />
      </label>
      <div className="row">
        <button
          type="button"
          className="btn small"
          disabled={sync.status === 'syncing' || !(cfg.gistId || cfg.token)}
          onClick={() => {
            const next = { ...cfg, autoSync: true }
            sync.saveConfig(next)
            void (next.gistId ? sync.sync(next) : sync.newGist(next))
          }}
        >
          {cfg.gistId ? 'Save and sync' : 'Create a private gist'}
        </button>
        <span role="status">
          {sync.status === 'syncing' && 'Syncing'}
          {sync.status === 'synced' && (sync.config.token ? 'Synced' : 'Read from the gist. Add a token to save back to it.')}
          {sync.status === 'error' && sync.error}
        </span>
      </div>
      <div className="row">
        <button type="button" className="btn small" onClick={exportFile}>
          Save a backup file
        </button>
        <label className="btn small">
          Load a backup file
          <input
            type="file"
            accept="application/json"
            className="sr"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try {
                sync.importText(await file.text())
                setFileError(null)
              } catch {
                setFileError('That isn’t a progress file.')
              }
            }}
          />
        </label>
        {fileError && <span role="alert">{fileError}</span>}
      </div>

      <details>
        <summary>Test the piano connection</summary>
        <p>
          Keys and sound: {midi.portsFound.mainIn ?? 'not found'}. Screen and pads: {midi.portsFound.dawOut ?? 'not found'}
          {midi.connected && !midi.dawSynced && '. Press DAW CTRL on the FANTOM to wake its screen'}.
        </p>
        <div className="row">
          <button type="button" className="btn small" onClick={midi.connect}>
            Look again
          </button>
          <button type="button" className="btn small" disabled={!midi.connected} onClick={midi.reconnectDawCtrl}>
            Restart its screen
          </button>
          <button type="button" className="btn small" disabled={!midi.connected} onClick={midi.runRainbowWave}>
            Sweep the pads
          </button>
        </div>
        <div className="row">
          <input value={text} maxLength={6} aria-label="Text for the FANTOM’s screen" onChange={(e) => setText(e.target.value)} />
          <button type="button" className="btn small" disabled={!midi.connected} onClick={() => midi.setBeatDisplay(text)}>
            Show on its screen
          </button>
        </div>
        <div className="row swatches" role="group" aria-label="Pad colour">
          {FANTOM_PALETTE_SWATCHES.map((c) => (
            <button key={c.code} type="button" title={c.name} aria-label={c.name} disabled={!midi.connected} style={{ background: c.css }} onClick={() => midi.setAllPadsColor(Array(16).fill(c.code))} />
          ))}
        </div>
        <label className="field">
          Zone to adjust
          <select value={zone} onChange={(e) => setZone(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Filter cutoff
          <input type="range" min={0} max={127} defaultValue={64} disabled={!midi.connected} onChange={(e) => midi.sendFantomCutoff(zone - 1, Number(e.target.value))} />
        </label>
        <label className="field">
          Resonance
          <input type="range" min={0} max={127} defaultValue={64} disabled={!midi.connected} onChange={(e) => midi.sendFantomResonance(zone - 1, Number(e.target.value))} />
        </label>
        <ol className="log">
          {midi.midiLog.slice(0, 12).map((e) => (
            <li key={e.id}>
              {e.time} {e.direction === 'IN' ? 'from' : 'to'} FANTOM: {e.summary}
            </li>
          ))}
        </ol>
      </details>
    </Sheet>
  )
}
