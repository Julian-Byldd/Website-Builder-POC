'use client'
import { useEffect } from 'react'
import { useParams } from 'next/navigation'

/** The short link a guest opens (/i/<id>). It shows the site for just that link's events. */
export default function InviteLink() {
  const { token } = useParams<{ token: string }>()
  useEffect(() => { if (token) location.replace(`/preview?link=${encodeURIComponent(token)}`) }, [token])
  return null
}
