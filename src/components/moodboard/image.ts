/** Reads an image file as a data URL, shrunk so saved boards stay small. */
export function shrinkDataUrl(src: Blob | string, maxSide = 900, quality = 0.85): Promise<{ url: string; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const done = (url: string) => {
      const img = new Image()
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
        if (k === 1 && !url.startsWith('data:image/png')) return resolve({ url, w: img.naturalWidth, h: img.naturalHeight })
        const cv = document.createElement('canvas')
        cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k))
        cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
        // keep transparency for pngs that have it small; otherwise jpeg
        resolve({ url: cv.toDataURL('image/jpeg', quality), w: cv.width, h: cv.height })
      }
      img.onerror = () => reject(new Error('That file is not an image I can read.'))
      img.src = url
    }
    if (typeof src === 'string') return done(src)
    const r = new FileReader()
    r.onload = () => done(String(r.result))
    r.onerror = () => reject(new Error('Could not read the file.'))
    r.readAsDataURL(src)
  })
}

export function imageSize(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 })
    img.onerror = () => resolve({ w: 1, h: 1 })
    img.src = url
  })
}

/** Polaroid node size for an image: width 240, photo area follows the aspect ratio (height capped at 1.6x). */
export function polaroidSize(w: number, h: number) {
  const W = 240
  const photoH = Math.min(220 * (h / w), W * 1.6 - 60)
  return { width: W, height: Math.round(photoH + 60) }
}

export async function dataUrlToFile(url: string, name: string): Promise<File> {
  const blob = await (await fetch(url)).blob()
  return new File([blob], name.replace(/\.[^.]+$/, '') + '.jpg', { type: blob.type || 'image/jpeg' })
}
