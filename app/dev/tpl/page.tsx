'use client'
import { useEffect, useState } from 'react'
import type { Data } from '@measured/puck'
import { SiteView } from '../../../src/puck/SiteView'
import { initialData } from '../../../src/puck/config'
import { applyTemplate } from '../../../src/puck/site'

/** Development only: /dev/tpl?id=royal shows a built-in template with the sample content, no editor (used to compare templates with their originals). */
export default function DevTpl() {
  const [d, setD] = useState<Data | null>(null)
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('id') || 'rajwada'
    setD(applyTemplate(initialData(), id))
  }, [])
  if (process.env.NODE_ENV === 'production' || !d) return null
  return <SiteView initial={d} published />
}
