'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import type { Data } from '@measured/puck'
import { SiteView } from '../../../src/puck/SiteView'

/** A published site, served at <slug>.<root domain> (the middleware rewrites those hosts to this page) and at /site/<slug>. */
export default function PublishedSite() {
  const { slug } = useParams<{ slug: string }>()
  const [data, setData] = useState<Data | null>(null)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    fetch(`/api/sites/${encodeURIComponent(slug)}`).then(async (r) => { if (r.ok) setData(await r.json()); else setMissing(true) }).catch(() => setMissing(true))
  }, [slug])
  if (missing) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', font: '16px system-ui', color: '#555' }}>This website has not been published yet.</div>
  if (!data) return null
  return <SiteView initial={data} published />
}
