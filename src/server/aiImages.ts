import { promises as fs } from 'fs'
import path from 'path'
import { randomBytes } from 'crypto'
import { db, hasDb } from './db'
import { idOf } from './projects'
import { MAX_BYTES, MIME, sniff } from './moodboardFiles'

/**
 * Pictures for the AI assistant: photos a person uploads in the chat and pictures the assistant generates for them.
 * They are kept apart from the moodboard (own Mongo collection `ai_images`, own folder `.data/ai-images`), tagged with the project they belong to,
 * and are only used to make templates. A file is served by its random name (so a published site can show it) but listed and deleted only by its owner.
 *
 * Mongo document: { _id: '<24 hex>.<ext>', project: sha256(token), source: 'upload' | 'generated' | 'extract', prompt?, type, bytes, createdAt }
 */
const dir = () => process.env.AI_IMAGES_DIR || path.join(process.cwd(), '.data', 'ai-images')
const NAME = /^[a-f0-9]{24}\.(jpg|png|webp|gif)$/
export const isAiImageName = (n: string) => NAME.test(n)
export const MAX_PER_PROJECT = 40
export interface AiImage { id: string; url: string; source: 'upload' | 'generated' | 'extract'; prompt?: string; at: number }
interface Row { _id: string; project: string; source: 'upload' | 'generated' | 'extract'; prompt?: string; type: string; bytes: { value(): Uint8Array }; createdAt: Date }
const urlOf = (id: string) => `/api/ai-images/file/${id}`
const col = async () => (await db()).collection<Row>('ai_images')

export async function listAiImages(token: string): Promise<AiImage[]> {
  const project = idOf(token)
  if (hasDb()) {
    const rows = await (await col()).find({ project }, { projection: { bytes: 0 } }).sort({ createdAt: -1 }).toArray()
    return rows.map((r) => ({ id: r._id, url: urlOf(r._id), source: r.source, prompt: r.prompt, at: r.createdAt.getTime() }))
  }
  try {
    const out: AiImage[] = []
    for (const f of await fs.readdir(dir())) {
      if (!f.endsWith('.json')) continue
      try {
        const m = JSON.parse(await fs.readFile(path.join(dir(), f), 'utf8'))
        if (m.project === project) out.push({ id: m.id, url: urlOf(m.id), source: m.source, prompt: m.prompt, at: m.at })
      } catch { /* skip */ }
    }
    return out.sort((a, b) => b.at - a.at)
  } catch { return [] }
}

export async function saveAiImage(token: string, buf: Buffer, source: 'upload' | 'generated' | 'extract', prompt?: string): Promise<AiImage> {
  if (buf.length > MAX_BYTES) throw new Error('That picture is too big (8 MB at most).')
  const ext = sniff(buf)
  if (!ext) throw new Error('That file is not a picture I can use (jpg, png, webp or gif).')
  if (source !== 'extract' && (await listAiImages(token)).filter((i) => i.source !== 'extract').length >= MAX_PER_PROJECT) throw new Error(`You can keep ${MAX_PER_PROJECT} pictures here. Delete a few first.`)
  const id = `${randomBytes(12).toString('hex')}.${ext}`
  const project = idOf(token)
  const at = Date.now()
  const note = prompt ? prompt.slice(0, 400) : undefined
  if (hasDb()) await (await col()).insertOne({ _id: id, project, source, prompt: note, type: MIME[ext], bytes: buf, createdAt: new Date(at) } as never)
  else {
    await fs.mkdir(dir(), { recursive: true })
    await fs.writeFile(path.join(dir(), id), buf)
    await fs.writeFile(path.join(dir(), id + '.json'), JSON.stringify({ id, project, source, prompt: note, at }))
  }
  return { id, url: urlOf(id), source, prompt: note, at }
}

export async function readAiImage(name: string): Promise<{ data: Buffer; type: string } | null> {
  if (!isAiImageName(name)) return null
  if (hasDb()) {
    const r = await (await col()).findOne({ _id: name })
    return r ? { data: Buffer.from(r.bytes.value()), type: r.type } : null
  }
  try { return { data: await fs.readFile(path.join(dir(), name)), type: MIME[name.split('.')[1]] } } catch { return null }
}

/** The pictures with these ids, only when they belong to the project (the order asked for is kept). */
export async function ownedAiImages(token: string, ids: string[]): Promise<{ id: string; url: string; data: Buffer; type: string }[]> {
  const mine = new Set((await listAiImages(token)).map((i) => i.id))
  const out: { id: string; url: string; data: Buffer; type: string }[] = []
  for (const id of ids) {
    if (!mine.has(id)) continue
    const r = await readAiImage(id)
    if (r) out.push({ id, url: urlOf(id), ...r })
  }
  return out
}

export async function removeAiImage(token: string, id: string): Promise<boolean> {
  if (!isAiImageName(id) || !(await listAiImages(token)).some((i) => i.id === id)) return false
  if (hasDb()) await (await col()).deleteOne({ _id: id, project: idOf(token) })
  else { await fs.rm(path.join(dir(), id), { force: true }); await fs.rm(path.join(dir(), id + '.json'), { force: true }) }
  return true
}
