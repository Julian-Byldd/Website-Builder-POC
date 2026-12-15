'use client'
import dynamic from 'next/dynamic'

// The original hand-built editor, kept at /classic for comparison. It reads localStorage, so it renders on the client only.
const App = dynamic(() => import('../../src/App'), { ssr: false })

export default function Page() {
  return <App />
}
