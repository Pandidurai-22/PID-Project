import { useEffect, useState } from 'react'

/** Load an ngrok image with the header <img> cannot send, and return a blob URL. */
export function useDisplayImageUrl(url: string | null | undefined): string | undefined {
  const [src, setSrc] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!url) {
      setSrc(undefined)
      return
    }
    if (!url.includes('ngrok')) {
      setSrc(url)
      return
    }

    let objectUrl: string | null = null
    let cancelled = false
    setSrc(undefined)

    fetch(url, { headers: { 'ngrok-skip-browser-warning': 'true' } })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.blob()
      })
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setSrc(undefined)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url])

  return src
}
