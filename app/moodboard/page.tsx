import type { Metadata } from 'next'
import MoodboardClient from './MoodboardClient'

export const metadata: Metadata = { title: 'Moodboard' }

export default function Page() {
  return <MoodboardClient />
}
