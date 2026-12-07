import { useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { check } from '@tauri-apps/plugin-updater'
import type { Update } from '@tauri-apps/plugin-updater'
import type { Language } from './i18n.ts'

const messages = {
  en: {
    title: 'Check for updates', close: 'Close', retry: 'Try again',
    checking: 'Checking for updates…', current: 'ReadmeZoom is up to date.',
    checkFailed: 'Could not check for updates. Check your connection and try again.',
    available: 'Available version', install: 'Download and install',
    save: 'Save your tour before updating. ReadmeZoom closes during installation.',
    downloading: 'Downloading update…', installing: 'Starting installation…',
    installFailed: 'The update could not be installed. Try again.',
  },
  zh: {
    title: '检查更新', close: '关闭', retry: '重试',
    checking: '正在检查更新…', current: 'ReadmeZoom 已是最新版本。',
    checkFailed: '无法检查更新。请检查网络后重试。',
    available: '可用版本', install: '下载并安装',
    save: '请先保存导览。安装更新时，ReadmeZoom 会关闭。',
    downloading: '正在下载更新…', installing: '正在启动安装…',
    installFailed: '无法安装更新，请重试。',
  },
}

type Status = 'checking' | 'current' | 'checkFailed' | 'available' | 'downloading' | 'installing' | 'installFailed'

export function DesktopUpdate({ lang }: { lang: Language }) {
  const words = messages[lang]
  const dialog = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState<Status>('checking')
  const [available, setAvailable] = useState<Update | null>(null)
  const [percent, setPercent] = useState<number | null>(null)
  const installing = status === 'downloading' || status === 'installing'

  async function checkForUpdate() {
    setStatus('checking')
    setAvailable(null)
    try {
      await available?.close()
      const update = await check({ timeout: 15_000 })
      setAvailable(update)
      setStatus(update ? 'available' : 'current')
    } catch {
      setStatus('checkFailed')
    }
  }

  async function installUpdate() {
    if (!available || installing) return
    setStatus('downloading')
    setPercent(null)
    let bytes = 0
    let total: number | undefined
    try {
      await available.downloadAndInstall(event => {
        if (event.event === 'Started') total = event.data.contentLength
        if (event.event === 'Progress') {
          bytes += event.data.chunkLength
          if (total) setPercent(Math.min(100, Math.round(bytes * 100 / total)))
        }
        if (event.event === 'Finished') setStatus('installing')
      })
    } catch {
      setStatus('installFailed')
    }
  }

  return <>
    <button className="icon-btn" title={words.title} aria-label={words.title} onClick={() => {
      dialog.current?.showModal()
      void checkForUpdate()
    }}><RefreshCw size={17} /></button>
    <dialog className="dialog guide" ref={dialog} aria-labelledby="update-title"
      onCancel={event => { if (installing || status === 'checking') event.preventDefault() }}>
      <div className="dialog-heading">
        <h2 id="update-title">{words.title}</h2>
        <button className="icon-btn" title={words.close} aria-label={words.close}
          disabled={installing || status === 'checking'} onClick={() => dialog.current?.close()}><X size={19} /></button>
      </div>
      <p role="status">{status === 'available' ? `${words.available} ${available?.version}` : words[status]}
        {status === 'downloading' && percent !== null ? ` ${percent}%` : ''}</p>
      {(status === 'available' || status === 'installFailed') && <>
        <p>{words.save}</p>
        <div className="dialog-actions"><button className="button primary" onClick={() => void installUpdate()}>{words.install}</button></div>
      </>}
      {status === 'checkFailed' && <div className="dialog-actions">
        <button className="button" onClick={() => void checkForUpdate()}>{words.retry}</button>
      </div>}
    </dialog>
  </>
}
