import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react'
import type { Copy } from './ExportDialog.tsx'
import type { Screenshot } from './input.ts'
import { maxShots } from './tour.ts'
import type { Shot } from './tour.ts'

export function SceneStrip({ shots, selected, words, busy, preview, onSelect, onAdd, onMove, onRemove }: {
  shots: Shot<Screenshot>[]; selected: number; words: Copy; busy: boolean; preview: boolean;
  onSelect: (index: number) => void; onAdd: () => void;
  onMove: (offset: number) => void; onRemove: () => void;
}) {
  return <section className="scene-strip" aria-label={words.scenes}>
    <div className="scene-strip-header">
      <div className="scene-strip-title"><h2>{words.scenes}</h2><span>{shots.length}/{maxShots}</span></div>
      <div className="scene-actions">
        {shots.length > 1 && <>
          <button className="icon-btn" disabled={busy || preview || selected === 0} aria-label={words.sceneLeft} title={words.sceneLeft}
            onClick={() => onMove(-1)}><ArrowLeft size={16} /></button>
          <button className="icon-btn" disabled={busy || preview || selected === shots.length - 1} aria-label={words.sceneRight} title={words.sceneRight}
            onClick={() => onMove(1)}><ArrowRight size={16} /></button>
          <button className="icon-btn delete" disabled={busy || preview} aria-label={words.removeScene} title={words.removeScene}
            onClick={onRemove}><Trash2 size={15} /></button>
        </>}
        <button className="button" disabled={busy || shots.length >= maxShots} onClick={onAdd}><ImagePlus size={15} />{words.addScene}</button>
      </div>
    </div>
    <div className="scene-list">
      {shots.map(({ source }, index) => <button type="button" className={selected === index ? 'scene-thumb active' : 'scene-thumb'}
        key={index} aria-pressed={selected === index}
        aria-label={`${words.scene} ${index + 1} · ${source.name}`}
        disabled={busy} onClick={() => onSelect(index)}>
        <img src={source.url} alt="" /><span>{index + 1}</span>
      </button>)}
    </div>
  </section>
}
