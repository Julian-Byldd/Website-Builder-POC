import { NextResponse } from 'next/server'
import { TOKEN } from '../../../src/server/projects'
import { MAX_BYTES } from '../../../src/server/moodboardFiles'
import { listAiImages, removeAiImage, saveAiImage } from '../../../src/server/aiImages'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The project's secret token travels in the `x-project` header (or the form field `projectId` for an upload), never in the address. */
const tokenOf = (req: Request) => { const t = req.headers.get('x-project') ?? ''; return TOKEN.test(t) ? t : '' }

export async function GET(req: Request) {
  const t = tokenOf(req)
  if (!t) return NextResponse.json({ error: 'no-project' }, { status: 400 })
  return NextResponse.json({ images: await listAiImages(t) })
}

/** POST multipart: `projectId` and one or more `file`s. Saves each as an upload of this project. */
export async function POST(req: Request) {
  let form: FormData
  try { form = await req.formData() } catch { return NextResponse.json({ error: 'Send the pictures as a form upload.' }, { status: 400 }) }
  const t = form.get('projectId')
  if (typeof t !== 'string' || !TOKEN.test(t)) return NextResponse.json({ error: 'no-project' }, { status: 400 })
  const files = form.getAll('file').filter((f): f is File => f instanceof File).slice(0, 10)
  if (!files.length) return NextResponse.json({ error: 'No picture received.' }, { status: 400 })
  const saved = []
  const problems: string[] = []
  for (const f of files) {
    if (f.size > MAX_BYTES) { problems.push(`${f.name}: too big (8 MB at most)`); continue }
    try { saved.push(await saveAiImage(t, Buffer.from(await f.arrayBuffer()), 'upload')) } catch (e) { problems.push(`${f.name}: ${e instanceof Error ? e.message : 'not saved'}`) }
  }
  return NextResponse.json({ images: saved, problems }, { status: saved.length ? 200 : 400 })
}

export async function DELETE(req: Request) {
  const t = tokenOf(req)
  const id = new URL(req.url).searchParams.get('id') ?? ''
  if (!t) return NextResponse.json({ error: 'no-project' }, { status: 400 })
  return (await removeAiImage(t, id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'not-found' }, { status: 404 })
}
