import { NextResponse } from 'next/server'
import { MAX_BYTES, saveImage } from '../../../../src/server/moodboardFiles'
import { TOKEN } from '../../../../src/server/projects'

export const runtime = 'nodejs'

/** POST multipart form with one `file` (a picture) and the project's `projectId` token. Saves it, tagged with the project, and returns { url }. */
export async function POST(req: Request) {
  let form: FormData
  try { form = await req.formData() } catch { return NextResponse.json({ error: 'Send the picture as a form upload.' }, { status: 400 }) }
  const f = form.get('file')
  if (!(f instanceof File)) return NextResponse.json({ error: 'No picture received.' }, { status: 400 })
  const t = form.get('projectId')
  const token = typeof t === 'string' && TOKEN.test(t) ? t : undefined
  if (f.size > MAX_BYTES) return NextResponse.json({ error: 'That picture is too big (8 MB at most).' }, { status: 413 })
  try {
    return NextResponse.json({ url: await saveImage(Buffer.from(await f.arrayBuffer()), token) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not save the picture.' }, { status: 400 })
  }
}
