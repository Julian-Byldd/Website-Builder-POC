import { readAiImage } from '../../../../../src/server/aiImages'

export const runtime = 'nodejs'

/** Serves a picture of the AI assistant by its random name (only names this app made are accepted). */
export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const img = await readAiImage(params.name)
  if (!img) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(img.data), { headers: { 'content-type': img.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
}
