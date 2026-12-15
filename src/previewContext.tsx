'use client'
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { Section } from './types'

/** Lets an editor supply its own renderer for site previews (the Puck editor draws them with Puck's Render). */
export type SitePreview = (sections: Section[], opts: { device: 'desktop' | 'mobile'; idp: string }) => ReactNode
export const PreviewCtx = createContext<SitePreview | null>(null)
export const useSitePreview = () => useContext(PreviewCtx)
