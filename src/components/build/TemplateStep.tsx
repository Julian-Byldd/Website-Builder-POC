'use client'
import { useState } from 'react'
import { useTemplates } from '../../useTemplates'
import type { AppState } from '../../types'
import type { Api } from '../../App'
import { TemplateCard, TemplatePreview } from '../TemplateParts'

const FILTERS = ['All templates', 'Royal & traditional', 'Modern & minimal', 'Floral & romantic', 'Luxury & editorial', 'Contemporary & elegant']

export function TemplateStep({ state, api }: { state: AppState; api: Api }) {
  const [filter, setFilter] = useState(FILTERS[0])
  const [view, setView] = useState<string | null>(null)
  const current = api.templateId()
  const all = useTemplates()
  const list = all.filter((t) => filter === FILTERS[0] || t.category === filter)

  return (
    <div className="bstep">
      <p className="caps">Step 1 of 4 · Choose a template</p>
      <h1 className="h1">Start with a look you love.</h1>
      <p className="sub">Each one fills with your details. Switch any time.</p>
      <div className="fchips">
        {FILTERS.map((f) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      {list.length === 0 && <p className="sub">No templates in this category yet. This POC includes five.</p>}
      <div className="tgrid">
        {list.map((t) => (
          <TemplateCard key={t.id} t={t} big on={t.id === current} useLabel="Use this template" onLabel="Continue with this"
            onUse={() => (t.id === current ? api.setStep(2) : api.applyTemplate(t.id))} onView={() => setView(t.id)} />
        ))}
      </div>
      {view && <TemplatePreview tplId={view} state={state} api={api} onClose={() => setView(null)} />}
    </div>
  )
}
