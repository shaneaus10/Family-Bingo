import { useRef, useState } from 'react'
import { useApp } from '../lib/context'
import { exportBackup, importBackup } from '../lib/db'
import { shareFiles } from '../lib/card'
import { today } from '../lib/game'
import { BUILD, refreshApp } from '../lib/update'
import { isMuted, setMuted } from '../lib/sound'
import { TopBar } from '../components/ui'

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function Settings() {
  const { go, reload } = useApp()
  const [mute, setMute] = useState(isMuted())
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const restore = async (f?: File) => {
    if (!f) return
    setError(''); setMsg('')
    try { const n = await importBackup(await f.text()); await reload(); setMsg(`Restored ${n} board${n === 1 ? '' : 's'}.`) } catch (e) { setError((e as Error).message) }
  }
  const refresh = async () => {
    setRefreshing(true); setRefreshError('')
    try { await refreshApp() } catch (e) { setRefreshError((e as Error).message); setRefreshing(false) }
  }
  return (
    <main className="page">
      <TopBar onBack={() => go({ at: 'home' })} />
      <h1 className="title">Settings</h1>
      <section className="stack">
        <h2>App updates</h2>
        <p>Get the newest squares, drawings and fixes. Your boards and photos stay put.</p>
        <button className="btn" disabled={refreshing} onClick={refresh}>{refreshing ? 'Refreshing…' : 'Refresh app'}</button>
        {refreshError && <p className="error" role="alert">{refreshError}</p>}
        <p className="quiet">This version is from {new Date(BUILD).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.</p>
      </section>
      <section className="stack">
        <h2>Sound</h2>
        <div className="seg"><button aria-pressed={!mute} onClick={() => { setMuted(false); setMute(false) }}>On</button><button aria-pressed={mute} onClick={() => { setMuted(true); setMute(true) }}>Off</button></div>
      </section>
      {!installed() && <section><h2>Play without a signal</h2><p>In Safari, tap the Share button, then Add to Home Screen. Open it from there once while you're online and it will work anywhere after that.</p></section>}
      <section className="stack">
        <h2>Backup</h2>
        <p>Your boards, squares and photos live only on this device. Save a backup after a trip, or use one to move to a new phone.</p>
        <button className="btn quietbtn" onClick={async () => { setError(''); try { await shareFiles([new File([await exportBackup()], `family-bingo-${today()}.json`, { type: 'application/json' })]) } catch { setError("The backup couldn't be made.") } }}>Save a backup</button>
        <button className="btn quietbtn" onClick={() => file.current?.click()}>Restore a backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} />
        {msg && <p className="note" role="status">{msg}</p>}{error && <p className="error" role="alert">{error}</p>}
      </section>
      <section><h2>Drawings</h2><p className="quiet">Many come from your own printed cards. Others are re-inked from game-icons.net (CC BY 3.0) and Fluent Emoji (MIT). The full list is in the project's CREDITS file.</p></section>
    </main>
  )
}
