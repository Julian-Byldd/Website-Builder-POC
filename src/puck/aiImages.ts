import { projectToken } from '../projectSync'

/** The assistant's own pictures (photos uploaded in the chat and pictures it generated). Kept on the server, apart from the moodboard. */
export interface AiImage { id: string; url: string; source: 'upload' | 'generated' | 'extract'; prompt?: string; at: number }
const head = () => ({ 'x-project': projectToken() })

export async function listAiImages(): Promise<AiImage[]> {
  try { const r = await fetch('/api/ai-images', { headers: head() }); return r.ok ? (await r.json()).images ?? [] : [] } catch { return [] }
}
export async function uploadAiImages(files: File[]): Promise<{ images: AiImage[]; problems: string[] }> {
  const f = new FormData(); f.append('projectId', projectToken()); files.forEach((x) => f.append('file', x))
  try { const r = await fetch('/api/ai-images', { method: 'POST', body: f }); const j = await r.json().catch(() => ({})); return { images: j.images ?? [], problems: j.problems ?? (j.error ? [j.error] : []) } } catch { return { images: [], problems: ['Could not reach the server.'] } }
}
export async function generateAiImage(prompt: string, aspect: string, quality: string, fromIds: string[] = []): Promise<{ image?: AiImage; error?: string }> {
  try {
    const r = await fetch('/api/ai-images/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId: projectToken(), prompt, aspect, quality, fromIds }) })
    const j = await r.json().catch(() => ({}))
    return r.ok && j.image ? { image: j.image } : { error: j.error || 'Could not make the picture.' }
  } catch { return { error: 'Could not reach the server.' } }
}
export async function removeAiImage(id: string): Promise<boolean> {
  try { return (await fetch(`/api/ai-images?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: head() })).ok } catch { return false }
}
