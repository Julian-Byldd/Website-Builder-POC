/**
 * Saves your work on the server so it follows you to another browser. There are no accounts: the first visit makes a long secret
 * token, kept in this browser and in the address (?projectId=...). Opening that address anywhere loads the same project.
 */
export const TOKEN_KEY = 'wb-project'
export const AT_KEY = 'wb-puck-v4-at'
const OK = /^[a-f0-9]{32,64}$/

export interface RemoteProject {
  data: any
  moodboards: Record<string, { board: any; at: number }>
  meta: { published?: { slug: string; url: string; at: string }; publishKey?: string }
  updatedAt: number
}
export interface Patch { data?: unknown; moodboard?: { id: string; board: unknown; at: number }; meta?: RemoteProject['meta'] }

const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')

/** The token of the project in this browser (from the address, else the one saved here, else a new one), and keeps the address in step. */
export function projectToken(): string {
  const url = new URL(location.href)
  const fromUrl = url.searchParams.get('projectId') ?? url.searchParams.get('p') ?? ''
  let stored = ''
  try { stored = localStorage.getItem(TOKEN_KEY) ?? '' } catch { /* blocked */ }
  const t = OK.test(fromUrl) ? fromUrl : OK.test(stored) ? stored : fresh()
  if (stored !== t) {
    try { localStorage.setItem(TOKEN_KEY, t); if (stored) localStorage.removeItem(AT_KEY) } catch { /* blocked */ }
  }
  if (url.searchParams.get('projectId') !== t || url.searchParams.has('p')) { url.searchParams.delete('p'); url.searchParams.set('projectId', t); history.replaceState(null, '', url) }
  return t
}

export const projectLink = (path = '/') => `${location.origin}${path}?projectId=${projectToken()}`

/** The saved project, null if none exists yet, 'error' if the server could not be reached. */
export async function pullProject(token: string): Promise<RemoteProject | null | 'error'> {
  try {
    const r = await fetch(`/api/projects/${token}`, { cache: 'no-store' })
    if (r.status === 404) return null
    if (!r.ok) return 'error'
    return await r.json()
  } catch { return 'error' }
}

/** Resolves with the server's save time, or null when saving failed (the copy in this browser is still there). */
export async function pushProject(token: string, patch: Patch): Promise<number | null> {
  try {
    const r = await fetch(`/api/projects/${token}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch), keepalive: JSON.stringify(patch).length < 60000 })
    if (!r.ok) return null
    return (await r.json()).updatedAt as number
  } catch { return null }
}

/** One debounced saver per key: the latest value wins, nothing is sent while you are still typing. */
export function debouncer(ms = 1500) {
  let t: ReturnType<typeof setTimeout> | undefined
  return (fn: () => void) => { clearTimeout(t); t = setTimeout(fn, ms) }
}
