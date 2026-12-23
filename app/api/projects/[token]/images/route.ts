import { NextResponse } from 'next/server'
import { TOKEN } from '../../../../../src/server/projects'
import { listProjectImages } from '../../../../../src/server/moodboardFiles'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The pictures uploaded in this project's moodboard (the secret project link is the key). */
export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!TOKEN.test(params.token)) return NextResponse.json({ error: 'Bad project link.' }, { status: 400 })
  try {
    return NextResponse.json({ images: await listProjectImages(params.token) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not read the pictures.' }, { status: 500 })
  }
}
