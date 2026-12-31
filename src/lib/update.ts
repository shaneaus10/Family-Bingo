/** When this copy of the app was built. Set at build time in vite.config.ts. */
declare const __BUILD__: string
export const BUILD = __BUILD__

const PENDING = 'bingo-refresh'

/** Resolves once the new copy is fully stored on the phone. If it can't be, the old copy stays in place. */
const stored = (w: ServiceWorker) => new Promise<void>((ok, bad) => {
  const fail = () => bad(new Error("The update didn't finish downloading. Your app still works. Try again with a stronger signal."))
  const timer = setTimeout(fail, 180_000)
  const look = () => {
    if (w.state === 'activated') { clearTimeout(timer); ok() }
    if (w.state === 'redundant') { clearTimeout(timer); fail() }
  }
  w.addEventListener('statechange', look); look()
})

/** Fetch the newest published version, then reopen the app. Never touches boards, photos or squares. */
export async function refreshApp() {
  let newest: string
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
    if (!r.ok) throw new Error()
    newest = (await r.json()).build
  } catch { throw new Error("Refreshing needs internet, and the app couldn't connect. Nothing has changed.") }
  if (newest !== BUILD) {
    const reg = await navigator.serviceWorker?.getRegistration()
    // A dropped connection here is reported the same way as a download that stops partway.
    try { await reg?.update() } catch { throw new Error("The update didn't finish downloading. Your app still works. Try again with a stronger signal.") }
    const w = reg?.installing ?? reg?.waiting
    if (w) await stored(w)
  }
  sessionStorage.setItem(PENDING, JSON.stringify({ from: BUILD, to: newest }))
  location.reload()
}

const readResult = () => {
  const raw = sessionStorage.getItem(PENDING)
  if (!raw) return ''
  sessionStorage.removeItem(PENDING)
  const { from, to } = JSON.parse(raw) as { from: string; to: string }
  if (BUILD !== from) return 'Updated to the newest version.'
  return to === BUILD ? 'You have the newest version.' : "A new version is out but hasn't reached this phone yet. Try again in a few minutes."
}
/** What the refresh that just reopened the app did, if there was one. */
export const refreshResult = readResult()
