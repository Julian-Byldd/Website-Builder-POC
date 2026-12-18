'use client'
import type { ReactNode } from 'react'

export const Ico = {
  add: <svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12" /></svg>,
  ai: <svg viewBox="0 0 20 20"><path d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6z" /></svg>,
  text: <svg viewBox="0 0 20 20"><path d="M5 5h10M10 5v10" /></svg>,
  marks: <svg viewBox="0 0 20 20"><path d="M10 3v14M3 10h14M5 5l10 10M15 5L5 15" /></svg>,
  colour: <svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="5.5" /></svg>,
  more: <svg viewBox="0 0 20 20"><path d="M4 10h.01M10 10h.01M16 10h.01" strokeWidth="2.6" /></svg>,
}

export function ToolBtn({ icon, label, active, accent, onClick, title }: { icon: ReactNode; label: string; active?: boolean; accent?: boolean; onClick: () => void; title?: string }) {
  return (
    <button type="button" className={`mb-tool${active ? ' on' : ''}${accent ? ' accent' : ''}`} onClick={onClick} title={title ?? label}>
      {icon}<span>{label}</span>
    </button>
  )
}
