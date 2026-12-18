import { promises as fs } from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import { PATH_MODE } from '../domain'
import { db, hasDb } from './db'

/**
 * Published sites are stored as one JSON file per site. On Render, attach a persistent disk and point SITES_DIR at it
 * (for example /var/data/sites), otherwise the files are lost on every deploy.
 */
const dir = () => process.env.SITES_DIR || path.join(process.cwd(), '.data', 'sites')
const file = (slug: string) => path.join(dir(), `${slug}.json`)
const hash = (k: string) => createHash('sha256').update(k).digest('hex')

export interface StoredSite { data: unknown; publishedAt: string; keyHash: string }

export const readSite = async (slug: string): Promise<StoredSite | null> => {
  if (hasDb()) {
    const r = await (await db()).collection<{ _id: string; data: unknown; keyHash: string; publishedAt: Date }>('sites').findOne({ _id: slug })
    return r ? { data: r.data, keyHash: r.keyHash, publishedAt: r.publishedAt.toISOString() } : null
  }
  try { return JSON.parse(await fs.readFile(file(slug), 'utf8')) } catch { return null }
}

/** The editor that first published a slug keeps it: it proves this with a random key kept in its browser. */
export async function saveSite(slug: string, data: unknown, key: string): Promise<'ok' | 'taken'> {
  const old = await readSite(slug)
  if (old && old.keyHash !== hash(key)) return 'taken'
  if (hasDb()) {
    await (await db()).collection<{ _id: string }>('sites').updateOne({ _id: slug }, { $set: { data: JSON.parse(JSON.stringify(data)), keyHash: hash(key), publishedAt: new Date() } } as never, { upsert: true })
    return 'ok'
  }
  await fs.mkdir(dir(), { recursive: true })
  const site: StoredSite = { data, publishedAt: new Date().toISOString(), keyHash: hash(key) }
  await fs.writeFile(file(slug), JSON.stringify(site))
  return 'ok'
}

export async function removeSite(slug: string, key: string): Promise<'ok' | 'denied' | 'missing'> {
  const old = await readSite(slug)
  if (!old) return 'missing'
  if (old.keyHash !== hash(key)) return 'denied'
  if (hasDb()) { await (await db()).collection<{ _id: string }>('sites').deleteOne({ _id: slug }); return 'ok' }
  await fs.unlink(file(slug))
  return 'ok'
}

export type DomainResult = { status: 'registered' | 'exists' | 'wildcard' | 'error'; message: string }

/**
 * Asks Render to serve <slug>.<root domain> for this service (needs RENDER_API_KEY and RENDER_SERVICE_ID).
 * If you added a wildcard domain (*.yourdomain.com) to the service in Render, every subdomain already works and this is skipped.
 */
export async function registerDomain(host: string): Promise<DomainResult> {
  if (PATH_MODE) return { status: 'wildcard', message: 'Served under the app address.' }
  const key = process.env.RENDER_API_KEY, service = process.env.RENDER_SERVICE_ID
  if (!key || !service) return { status: 'wildcard', message: 'Served through the wildcard domain (no Render API key set).' }
  try {
    const r = await fetch(`https://api.render.com/v1/services/${service}/custom-domains`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: host }),
    })
    if (r.status === 409) return { status: 'exists', message: `${host} is already connected.` }
    if (!r.ok) return { status: 'error', message: `Render answered ${r.status}: ${(await r.text()).slice(0, 200)}` }
    return { status: 'registered', message: `${host} was added in Render. Its certificate can take a few minutes.` }
  } catch (e) {
    return { status: 'error', message: `Could not reach Render: ${(e as Error).message}` }
  }
}
