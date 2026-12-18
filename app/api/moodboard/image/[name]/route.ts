import { readImage } from '../../../../../src/server/moodboardFiles'

export const runtime = 'nodejs'

/** Serves a saved moodboard picture. Only names this app made are accepted, so nothing else on the disk can be read. */
export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const img = await readImage(params.name)
  if (!img) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(img.data), {
    headers: { 'content-type': img.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  })
}
