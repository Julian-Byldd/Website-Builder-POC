'use client'
import { Render } from '@measured/puck'
import '@measured/puck/puck.css'
import type { Data } from '@measured/puck'
import { useEffect, useState } from 'react'
import { config, initialData } from '../../src/puck/config'

/** Read-only view of the site as saved by the Puck editor. */
export default function PreviewPage() {
  const [data, setData] = useState<Data | null>(null)
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  useEffect(() => {
    try {
      const raw = localStorage.getItem('wb-puck-v4')
      setData(raw ? JSON.parse(raw) : initialData())
    } catch {
      setData(initialData())
    }
  }, [])
  if (!data) return null
  return (
    <div className="preview-page">
      <div className="pp-bar">
        <a href="/">← Back to editor</a>
        <span className="grow" />
        <div className="seg device">
          <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
          <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
        </div>
      </div>
      <div className={`tpl-render ${device}`}><Render config={config} data={data} /></div>
    </div>
  )
}
