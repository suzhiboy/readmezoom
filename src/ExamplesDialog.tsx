import { useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowUpRight, Link2, X } from 'lucide-react'
import { exampleIds, exampleLink, examples } from './examples.ts'
import type { ExampleId } from './examples.ts'
import { messages } from './i18n.ts'
import type { Language } from './i18n.ts'

export function ExamplesDialog({ lang, onChoose, dialog }: {
  lang: Language; onChoose: (id: ExampleId) => void;
  dialog: RefObject<HTMLDialogElement | null>;
}) {
  const words = messages[lang]
  const linkInput = useRef<HTMLInputElement>(null)
  const [shared, setShared] = useState<{ id: ExampleId; copied: boolean } | null>(null)
  const shareUrl = (id: ExampleId) => {
    const base = import.meta.env.MODE === 'desktop' ? new URL(import.meta.env.VITE_PUBLIC_EDITOR_URL) : new URL(location.pathname, location.origin)
    const url = exampleLink(base, id)
    url.searchParams.set('lang', lang)
    return url.href
  }
  const repository = import.meta.env.VITE_REPOSITORY_URL

  async function copyLink(id: ExampleId) {
    try {
      await navigator.clipboard.writeText(shareUrl(id))
      setShared({ id, copied: true })
    } catch {
      setShared({ id, copied: false })
    }
  }

  return <dialog className="dialog examples-dialog" ref={dialog} aria-labelledby="examples-title" onClose={() => setShared(null)}>
    <div className="dialog-heading">
      <div><h2 id="examples-title">{words.examples}</h2><p>{words.examplesHelp}</p></div>
      <button className="icon-btn" aria-label={words.close} title={words.close} onClick={() => dialog.current?.close()}><X size={19} /></button>
    </div>
    <div className="example-grid">
      {exampleIds.map(id => {
        const example = examples[id]
        const { title, hint } = example.text[lang]
        return <article key={id} className="example-card">
          <button className="example-open" onClick={() => { dialog.current?.close(); onChoose(id) }}>
            <span className={`example-thumb ${id}`}>
              {example.shots.map(({ asset }) => <img key={asset} src={`${import.meta.env.BASE_URL}${asset}`} alt="" />)}
            </span>
            <span className="example-name">{title}<ArrowUpRight size={16} /></span>
            <span className="example-hint">{hint}</span>
          </button>
          <button className="button subtle example-share" onClick={() => void copyLink(id)}
            aria-label={`${words.copyExampleLink} · ${title}`}><Link2 size={15} />{words.copyExampleLink}</button>
        </article>
      })}
    </div>
    <div className="examples-status" role="status">
      {shared?.copied && words.exampleLinkCopied}
      {shared && !shared.copied && <label>{words.copyExampleLink}
        <input ref={linkInput} value={shareUrl(shared.id)} readOnly onFocus={() => linkInput.current?.select()} />
      </label>}
    </div>
    {repository && <a className="dialog-link" href={`${repository}/issues/new?template=showcase.yml`}>{words.submitShowcase}<ArrowUpRight size={14} /></a>}
  </dialog>
}
