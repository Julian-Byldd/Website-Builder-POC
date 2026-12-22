'use client'
import { useEffect, useState } from 'react'
import { shownThemes, customThemes, themeListeners } from './data'
import { loadTemplates } from './templates'
import type { Theme } from './types'

/** The full template list. It refreshes from the API when the component mounts, so a picker always shows every template. */
export function useTemplates(): Theme[] {
  const [list, setList] = useState<Theme[]>(() => [...shownThemes(), ...customThemes()])
  useEffect(() => {
    let live = true
    const refresh = () => live && setList([...shownThemes(), ...customThemes()])
    loadTemplates().then(refresh)
    // looks made by the AI assistant join the list as soon as they are created
    themeListeners.add(refresh)
    refresh()
    return () => { live = false; themeListeners.delete(refresh) }
  }, [])
  return list
}
