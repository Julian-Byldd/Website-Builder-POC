'use client'
import { useEffect, useState } from 'react'
import { THEMES } from './data'
import { loadTemplates } from './templates'
import type { Theme } from './types'

/** The full template list. It refreshes from the API when the component mounts, so a picker always shows every template. */
export function useTemplates(): Theme[] {
  const [list, setList] = useState<Theme[]>(() => [...THEMES])
  useEffect(() => {
    let live = true
    loadTemplates().then(() => live && setList([...THEMES]))
    return () => { live = false }
  }, [])
  return list
}
