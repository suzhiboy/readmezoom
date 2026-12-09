import type { ExampleId } from './examples.ts'
import type { Screenshot } from './input.ts'
import type { Focus, Theme } from './scene.ts'
import type { Shot } from './tour.ts'

export type EditorState = {
  shots: Shot<Screenshot>[]
  selectedShot: number
  selected: number
  pendingPoints: Focus[]
  theme: Theme
  keep: boolean
  example?: { id: ExampleId; shots: Shot<Screenshot>[]; theme: Theme } | null
}

type EditorChange = (editor: EditorState) => EditorState
type EditorAction =
  | { type: 'initialize' | 'select'; change: EditorChange }
  | { type: 'edit'; change: EditorChange; group?: symbol }
  | { type: 'undo' | 'redo' }

type HistoryEntry = { before: EditorState; after: EditorState }
type EditorHistory = {
  past: HistoryEntry[]
  present: EditorState
  future: HistoryEntry[]
  group?: symbol
}

const historyLimit = 30

export const initialHistory: EditorHistory = {
  past: [], future: [],
  present: { shots: [], selectedShot: 0, selected: -1, pendingPoints: [], theme: 'minimal', keep: false },
}

export function editorHistory(history: EditorHistory, action: EditorAction): EditorHistory {
  const { past, present, future } = history
  switch (action.type) {
    case 'undo': {
      const entry = past[past.length - 1]
      return entry ? { past: past.slice(0, -1), present: entry.before, future: [...future, entry] } : history
    }
    case 'redo': {
      const entry = future[future.length - 1]
      return entry ? { past: [...past, entry], present: entry.after, future: future.slice(0, -1) } : history
    }
    case 'initialize':
      return { past: [], present: action.change(present), future: [] }
    case 'select':
      return { ...history, present: action.change(present), group: undefined }
    case 'edit': {
      const next = action.change(present)
      if (next === present) return history
      const continuing = action.group !== undefined && action.group === history.group
      const before = continuing ? past[past.length - 1].before : present
      const earlier = continuing ? past.slice(0, -1) : past.slice(1 - historyLimit)
      return {
        past: [...earlier, { before, after: next }],
        present: next, future: [], group: action.group,
      }
    }
  }
}

export function updatePoints(editor: EditorState, points: Focus[], selected = editor.selected): EditorState {
  if (!editor.shots.length) return { ...editor, pendingPoints: points, selected }
  const shots = editor.shots.map((shot, index) => index === editor.selectedShot ? { ...shot, points } : shot)
  return { ...editor, shots, selected }
}
