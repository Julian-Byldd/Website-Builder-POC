import { promises as fs } from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { validateTemplate } from '../../../src/templates'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DIR = path.join(process.cwd(), 'templates')

/** GET /api/templates: every valid template in /templates, in order. Invalid files are listed under `skipped`. */
export async function GET() {
  let files: string[] = []
  try {
    files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.json'))
  } catch {
    return NextResponse.json({ templates: [], skipped: [] })
  }
  const templates = []
  const skipped: { file: string; error: string }[] = []
  for (const f of files) {
    try {
      const v = validateTemplate(JSON.parse(await fs.readFile(path.join(DIR, f), 'utf8')))
      if (v.ok) templates.push(v.template)
      else skipped.push({ file: f, error: v.error })
    } catch {
      skipped.push({ file: f, error: 'not valid JSON' })
    }
  }
  templates.sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
  return NextResponse.json({ templates, skipped })
}
