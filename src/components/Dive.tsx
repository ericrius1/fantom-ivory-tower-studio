import { useEffect, useRef, useState } from 'react'
import type { Dive } from '../data/dives'
import type { useFantomMidi } from '../midi/useFantomMidi'
import { FigureView } from './Figures'
import { Action, Music } from './Text'

/** **Term** introduces a word; everything else is ordinary text. */
const Prose = ({ children }: { children: string }) => (
  <p>
    {children.split(/\*\*([^*]+)\*\*/).map((part, i) =>
      i % 2 ? (
        <dfn key={i}>
          <Music>{part}</Music>
        </dfn>
      ) : (
        <Music key={i}>{part}</Music>
      ),
    )}
  </p>
)

/** Optional reading that folds up over the page and folds away again. */
export function DiveSheet({
  dive,
  midi,
  hint,
  onCopy,
  onClose,
}: {
  dive: Dive
  midi: ReturnType<typeof useFantomMidi>
  /** How to close it from the piano, when that works. */
  hint: string | null
  onCopy: () => Promise<boolean>
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState<boolean | null>(null)
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="dive"
      aria-label={dive.title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      <header>
        <h2>
          <Music>{dive.title}</Music>
        </h2>
        {hint && <p className="status">{hint}</p>}
        <button type="button" className="btn" onClick={() => ref.current?.close()}>
          Back to the step
        </button>
      </header>
      <div className="dive-body">
        {dive.parts.map((part) => (
          <section key={part.heading} className={part.figure ? 'with-figure' : ''}>
            <div className="prose">
              <h3>
                <Music>{part.heading}</Music>
              </h3>
              {part.text.map((t) => (
                <Prose key={t}>{t}</Prose>
              ))}
              {part.terms && (
                <dl className="terms">
                  {part.terms.map(([term, meaning]) => (
                    <div key={term}>
                      <dt>
                        <Music>{term}</Music>
                      </dt>
                      <dd>
                        <Music>{meaning}</Music>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
            {part.figure && <FigureView fig={part.figure} midi={midi} />}
          </section>
        ))}
        {dive.tryIt && (
          <section className="try">
            <h3>Try it on the FANTOM</h3>
            <p>
              <Action>{dive.tryIt}</Action>
            </p>
          </section>
        )}
        <footer>
          <p>Want to go further? Copy this page and paste it into a chat with your question.</p>
          <button type="button" className="btn small" onClick={async () => setCopied(await onCopy())}>
            {copied ? 'Copied' : copied === false ? 'Copying was blocked. Try again' : 'Copy to ask about this'}
          </button>
        </footer>
      </div>
    </dialog>
  )
}
