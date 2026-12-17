import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * <slug>.<root domain> shows the published site <slug>. Everything on the root domain (the editor, /api) is left alone.
 * Set NEXT_PUBLIC_ROOT_DOMAIN to the domain you added in Render, for example "mywedding.in".
 */
const ROOT = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost:3000').replace(/^https?:\/\//, '').replace(/\/+$/, '')
const RESERVED = new Set(['www', 'app', 'api', 'admin', 'test', 'demo'])

export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').toLowerCase()
  const bare = host.split(':')[0]
  const rootBare = ROOT.split(':')[0]
  const sub = bare.endsWith(`.${rootBare}`) ? bare.slice(0, -(rootBare.length + 1)) : ''
  if (!sub || sub.includes('.') || RESERVED.has(sub)) return NextResponse.next()
  const { pathname } = req.nextUrl
  if (pathname.startsWith('/api/sites/') || pathname.startsWith('/_next') || pathname === '/favicon.ico') return NextResponse.next()
  const url = req.nextUrl.clone()
  url.pathname = `/site/${sub}`
  return NextResponse.rewrite(url)
}

export const config = { matcher: ['/((?!_next/static|_next/image).*)'] }
