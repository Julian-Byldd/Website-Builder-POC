import { promises as fs } from 'fs'
import path from 'path'
import { randomBytes } from 'crypto'
import { db, hasDb } from './db'
import { idOf } from './projects'

/**
 * Moodboard pictures are stored as plain files in one folder. On Render, attach a persistent disk and point MOODBOARD_DIR at it
 * (the default folder is lost on every deploy). Files are named by a random id, so a link cannot be guessed.
 */
const dir = () => process.env.MOODBOARD_DIR || path.join(process.cwd(), '.data', 'moodboard')

export const MAX_BYTES = 8 * 1024 * 1024
const NAME = /^[a-f0-9]{24}\.(jpg|png|webp|gif)$/
export const isImageName = (n: string) => NAME.test(n)

/** The type of an image from its first bytes (the browser's own claim is not trusted). */
export function sniff(b: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8) return 'jpg'
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp'
  if (b.length > 12 && b.subarray(0, 4).toString() === 'GIF8') return 'gif'
  return null
}

export const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }

/** Saves a picture and returns the address it is served from. Throws a short message the page can show. */
export async function saveImage(buf: Buffer, token?: string): Promise<string> {
  if (buf.length > MAX_BYTES) throw new Error('That picture is too big (8 MB at most).')
  const ext = sniff(buf)
  if (!ext) throw new Error('That file is not a picture I can use (jpg, png, webp or gif).')
  const name = `${randomBytes(12).toString('hex')}.${ext}`
  const project = token ? idOf(token) : null // which project the picture belongs to (the same id the project is stored under)
  if (hasDb()) {
    await (await db()).collection<{ _id: string }>('images').insertOne({ _id: name, type: MIME[ext], bytes: buf, project, createdAt: new Date() } as never)
    return `/api/moodboard/image/${name}`
  }
  await fs.mkdir(dir(), { recursive: true })
  await fs.writeFile(path.join(dir(), name), buf)
  if (project) await fs.writeFile(path.join(dir(), name + '.project'), project)
  return `/api/moodboard/image/${name}`
}

export async function readImage(name: string): Promise<{ data: Buffer; type: string } | null> {
  if (!isImageName(name)) return null
  if (hasDb()) {
    const r = await (await db()).collection<{ _id: string; type: string; bytes: { value(): Uint8Array } }>('images').findOne({ _id: name })
    return r ? { data: Buffer.from(r.bytes.value()), type: r.type } : null
  }
  try { return { data: await fs.readFile(path.join(dir(), name)), type: MIME[name.split('.')[1]] } } catch { return null }
}

/** The pictures that belong to a project (names, newest first). */
export async function listProjectImages(token: string): Promise<{ url: string; at: number }[]> {
  const project = idOf(token)
  if (hasDb()) {
    const rows = await (await db()).collection<{ _id: string; project?: string; createdAt: Date }>('images').find({ project }, { projection: { bytes: 0 } }).sort({ createdAt: -1 }).toArray()
    return rows.map((r) => ({ url: `/api/moodboard/image/${r._id}`, at: r.createdAt.getTime() }))
  }
  try {
    const out: { url: string; at: number }[] = []
    for (const f of await fs.readdir(dir())) {
      if (!f.endsWith('.project')) continue
      if ((await fs.readFile(path.join(dir(), f), 'utf8')) !== project) continue
      const name = f.slice(0, -'.project'.length)
      out.push({ url: `/api/moodboard/image/${name}`, at: (await fs.stat(path.join(dir(), name))).mtimeMs })
    }
    return out.sort((a, b) => b.at - a.at)
  } catch { return [] }
}
