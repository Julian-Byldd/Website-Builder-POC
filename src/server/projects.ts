import { promises as fs } from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import { db, hasDb } from './db'

/**
 * A project is everything one person is working on: the website, their moodboards and what they published.
 * There are no accounts. The secret link (?projectId=<token>) is the key; only a hash of it is stored.
 */
export interface Project {
  data: unknown
  moodboards: Record<string, { board: unknown; at: number }>
  meta: { published?: { slug: string; url: string; at: string }; publishKey?: string }
  updatedAt: number
}
export interface ProjectPatch {
  data?: unknown
  moodboard?: { id: string; board: unknown; at: number }
  meta?: Project['meta']
}

export const TOKEN = /^[a-f0-9]{32,64}$/
/** The id a project is stored under (a hash of its secret token). Pictures carry the same id, so they can be matched to their project. */
export const idOf = (token: string) => createHash('sha256').update(token).digest('hex')
const fdir = () => path.join(process.cwd(), '.data', 'projects')

/** Mongo documents may not hold keys that start with "$"; the saved site data never does, but a bad upload must not crash the save. */
const doc = (v: unknown) => JSON.parse(JSON.stringify(v ?? null))

export async function getProject(token: string): Promise<Project | null> {
  const id = idOf(token)
  if (hasDb()) {
    const x = await (await db()).collection<{ _id: string; data: unknown; moodboards?: Project['moodboards']; meta?: Project['meta']; updatedAt: Date }>('projects').findOne({ _id: id })
    return x ? { data: x.data, moodboards: x.moodboards ?? {}, meta: x.meta ?? {}, updatedAt: x.updatedAt.getTime() } : null
  }
  try { return JSON.parse(await fs.readFile(path.join(fdir(), id + '.json'), 'utf8')) } catch { return null }
}

/** Creates or updates a project. Only the parts that are sent are changed. */
export async function saveProject(token: string, patch: ProjectPatch): Promise<number> {
  const id = idOf(token)
  const now = Date.now()
  if (hasDb()) {
    const set: Record<string, unknown> = { updatedAt: new Date(now) }
    if (patch.data !== undefined) set.data = doc(patch.data)
    if (patch.moodboard) set[`moodboards.${patch.moodboard.id}`] = { board: doc(patch.moodboard.board), at: patch.moodboard.at }
    if (patch.meta?.published) set['meta.published'] = patch.meta.published
    if (patch.meta?.publishKey) set['meta.publishKey'] = patch.meta.publishKey
    await (await db()).collection<{ _id: string }>('projects').updateOne({ _id: id }, { $set: set, $setOnInsert: { createdAt: new Date(now) } } as never, { upsert: true })
    return now
  }
  const cur: Project = (await getProject(token)) ?? { data: null, moodboards: {}, meta: {}, updatedAt: 0 }
  if (patch.data !== undefined) cur.data = patch.data
  if (patch.moodboard) cur.moodboards = { ...cur.moodboards, [patch.moodboard.id]: { board: patch.moodboard.board, at: patch.moodboard.at } }
  if (patch.meta) cur.meta = { ...cur.meta, ...patch.meta }
  cur.updatedAt = now
  await fs.mkdir(fdir(), { recursive: true })
  await fs.writeFile(path.join(fdir(), id + '.json'), JSON.stringify(cur))
  return now
}
