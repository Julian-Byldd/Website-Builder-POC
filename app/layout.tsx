import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../src/styles.css'
import { fontsHref } from '../src/fonts'

export const metadata: Metadata = {
  title: 'Website & invites · Customise',
  description: 'Indian wedding website builder POC',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,400&family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=DM+Sans:wght@300;400;500&family=Inter:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href={fontsHref()} rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  )
}
