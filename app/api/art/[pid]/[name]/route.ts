import { NextResponse } from 'next/server'
import { getProjectById } from '../../../../../src/server/projects'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** GET /api/art/:projectId/:name.svg: a picture the AI drew for one person's template. The id is the project's hash and the name ends in a random part, so only that person's site knows where it is. */
export async function GET(_: Request, { params }: { params: { pid: string; name: string } }) {
  const m = /^([a-z0-9-]{1,70})\.svg$/.exec(params.name)
  if (!/^[a-f0-9]{64}$/.test(params.pid) || !m) return new NextResponse('not found', { status: 404 })
  const p = await getProjectById(params.pid).catch(() => null)
  const svg = p?.art?.[m[1]]
  if (!svg) return new NextResponse('not found', { status: 404 })
  return new NextResponse(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'x-content-type-options': 'nosniff' } })
}
