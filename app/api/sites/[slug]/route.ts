import { NextResponse } from 'next/server'
import { readSite } from '../../../../src/server/sites'

export const dynamic = 'force-dynamic'

/** The published site's data (public). */
export async function GET(_: Request, { params }: { params: { slug: string } }) {
  if (!/^[a-z0-9-]{3,40}$/.test(params.slug)) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const s = await readSite(params.slug)
  if (!s) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(s.data)
}
