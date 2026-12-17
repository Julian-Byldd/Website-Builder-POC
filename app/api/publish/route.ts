import { NextResponse } from 'next/server'
import { registerDomain, removeSite, saveSite } from '../../../src/server/sites'
import { slugStatus } from '../../../src/details'
import { siteHost, siteUrl } from '../../../src/domain'

export const dynamic = 'force-dynamic'

/** Publish: stores the site and connects <slug>.<root domain>. Body: { slug, data, key }. */
export async function POST(req: Request) {
  const { slug, data, key } = (await req.json().catch(() => ({}))) as { slug?: string; data?: unknown; key?: string }
  if (!slug || !data || !key || key.length < 16) return NextResponse.json({ error: 'Missing slug, data or key.' }, { status: 400 })
  if (slugStatus(slug) !== 'ok') return NextResponse.json({ error: 'That website link is not available. Choose another one in Build.' }, { status: 400 })
  if ((await saveSite(slug, data, key)) === 'taken') return NextResponse.json({ error: `${siteHost(slug)} already belongs to another website. Choose another link in Build.` }, { status: 409 })
  const domain = await registerDomain(siteHost(slug))
  return NextResponse.json({ url: siteUrl(slug), host: siteHost(slug), pathUrl: `/site/${slug}`, domain })
}

/** Unpublish: body { slug, key }. */
export async function DELETE(req: Request) {
  const { slug, key } = (await req.json().catch(() => ({}))) as { slug?: string; key?: string }
  if (!slug || !key) return NextResponse.json({ error: 'Missing slug or key.' }, { status: 400 })
  const r = await removeSite(slug, key)
  return NextResponse.json({ result: r }, { status: r === 'denied' ? 403 : 200 })
}
