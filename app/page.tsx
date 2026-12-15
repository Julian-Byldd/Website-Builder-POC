'use client'
import dynamic from 'next/dynamic'

// The Puck-based editor is the main editor. It reads localStorage, so it renders on the client only.
const PuckEditor = dynamic(() => import('../src/puck/PuckEditor'), { ssr: false })

export default function Page() {
  return <PuckEditor />
}
