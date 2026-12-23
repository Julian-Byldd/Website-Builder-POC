'use client'
import { useState } from 'react'
import { useTemplates } from '../../useTemplates'
import { deleteAiTemplate } from '../../templates'
import { forgetCustomTheme } from '../../data'
import type { AppState } from '../../types'
import type { Api } from '../../App'
import { KindGroups, TemplateCard, TemplatePreview } from '../TemplateParts'

const BASE_FILTERS = ['All templates', 'Royal & traditional', 'Modern & minimal', 'Floral & romantic', 'Luxury & editorial', 'Contemporary & elegant', 'Indian & traditional', 'Playful & illustrated', 'Dark & dramatic']

export function TemplateStep({ state, api }: { state: AppState; api: Api }) {
  const [filter, setFilter] = useState(BASE_FILTERS[0])
  const [view, setView] = useState<string | null>(null)
  const current = api.templateId()
  const all = useTemplates()
  // a chip for the looks the AI assistant made, shown once there is one
  const FILTERS = [...BASE_FILTERS, 'AI looks'].filter((f, i) => i === 0 || all.some((t) => t.category === f))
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
      <KindGroups list={list} render={(t) => (
        <TemplateCard key={t.id} t={t} big on={t.id === current} useLabel="Use this template" onLabel="Continue with this"
          onUse={() => (t.id === current ? api.setStep(2) : api.applyTemplate(t.id))} onView={() => setView(t.id)}
          onDelete={!(t.aiCreated || t.category === 'AI looks') ? undefined : async () => { const inUse = t.id === current; if (!window.confirm(`Delete the template “${t.name}”? It was made by the AI.${inUse ? ' Your site is using it, so it goes back to Rajwada (your content stays).' : ''}`)) return; if (inUse) api.applyTemplate('rajwada'); if (!t.aiCreated) { forgetCustomTheme(t.id); if (!inUse && current) api.applyTemplate(current); return } const err = await deleteAiTemplate(t.id); if (err) window.alert(err) }} />
      )} />
      {view && <TemplatePreview tplId={view} state={state} api={api} onClose={() => setView(null)} />}
    </div>
  )
}
