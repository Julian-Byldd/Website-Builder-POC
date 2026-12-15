'use client'
import dynamic from 'next/dynamic'

// The editor reads localStorage and uses browser drag-and-drop, so it renders on the client only.
const App = dynamic(() => import('../src/App'), { ssr: false })

export default function EditorClient() {
  return <App />
}
