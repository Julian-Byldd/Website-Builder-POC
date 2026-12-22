'use client'
import type { AppState } from '../../types'
import type { Api } from '../../App'
import { readImage } from '../../image'
import { MoodboardPicker } from '../../puck/config'
import { MORE_GROUPS } from '../../storyForm'
import type { MoreField } from '../../storyForm'

const count = (v: any) => Object.values(v ?? {}).reduce<number>((n, x) => n + (Array.isArray(x) ? x.filter((r) => Object.values(r ?? {}).some((s) => String(s ?? '').trim())).length : String(x ?? '').trim() ? 1 : 0), 0)

function Input({ f, value, onChange }: { f: MoreField; value: string; onChange: (v: string) => void }) {
  return f.area
    ? <label className="field">{f.label}<textarea rows={2} placeholder={f.ph} value={value} onChange={(e) => onChange(e.target.value)} /></label>
    : <label className="field">{f.label}<input placeholder={f.ph} value={value} onChange={(e) => onChange(e.target.value)} /></label>
}

/** The rest of the website's words: families, wedding party, travel, hotel, FAQ... Each group is optional; an empty one keeps the template's sample text. */
export function MoreCard({ state, api }: { state: AppState; api: Api }) {
  const more: Record<string, any> = state.story?.more ?? {}
  const set = (key: string, v: any) => api.setStory({ more: { ...more, [key]: v } })
  return (
    <div className="bcard">
      <div className="bcard-h"><h3>More for your website</h3><span className="tag">Optional</span></div>
      <p className="sub s">Open any part to fill it in. The preview changes as you type. Leave a part empty and the template’s sample words stay.</p>
      {MORE_GROUPS.map((g) => {
        const v = more[g.key] ?? {}
        const n = g.key === 'gallery' ? state.memories.length : count(v)
        return (
          <details key={g.key} className="more-grp">
            <summary>{g.title}{n > 0 && <em>{n} filled</em>}</summary>
            {g.hint && <p className="sub s">{g.hint}</p>}
            {(g.fields ?? []).map((f) => <Input key={f.k} f={f} value={v[f.k] ?? ''} onChange={(x) => set(g.key, { ...v, [f.k]: x })} />)}
            {g.key === 'gallery' && (
              <div className="more-list">
                <div className="mem-edit">
                  {state.memories.map((m, i) => <div key={i} className="mem"><img src={m} alt="" /><button className="icon" title="Remove" onClick={() => api.removeMemory(i)}>✕</button></div>)}
                </div>
                <label className="btn upload">Upload photos<input type="file" accept="image/*" multiple hidden onChange={async (e) => { for (const f of Array.from(e.target.files ?? [])) api.addMemory(await readImage(f, 700)) }} /></label>
                <MoodboardPicker onPick={(src) => api.addMemory(src)} />
              </div>
            )}
            {(g.lists ?? []).map((l) => {
              const rows: any[] = v[l.k] ?? []
              const setRow = (i: number, f: string, x: string) => set(g.key, { ...v, [l.k]: rows.map((r, k) => (k === i ? { ...r, [f]: x } : r)) })
              return (
                <div key={l.k} className="more-list">
                  <p className="label">{l.label}</p>
                  {rows.map((r, i) => (
                    <div className="more-row" key={i}>
                      <div className="more-fields">{l.fields.map((f) => <Input key={f.k} f={f} value={r?.[f.k] ?? ''} onChange={(x) => setRow(i, f.k, x)} />)}</div>
                      <button className="icon-x" title="Remove" onClick={() => set(g.key, { ...v, [l.k]: rows.filter((_, k) => k !== i) })}>✕</button>
                    </div>
                  ))}
                  <div className="fchips sm"><button onClick={() => set(g.key, { ...v, [l.k]: [...rows, Object.fromEntries(l.fields.map((f) => [f.k, '']))] })}>{l.add}</button></div>
                </div>
              )
            })}
          </details>
        )
      })}
    </div>
  )
}
