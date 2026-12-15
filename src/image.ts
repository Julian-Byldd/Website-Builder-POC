/** Read an image file and downscale it so saved state stays small. */
export function readImage(file: File, maxW = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onerror = () => reject(r.error)
    r.onload = () => {
      const img = new Image()
      img.onerror = () => resolve(String(r.result))
      img.onload = () => {
        const k = Math.min(1, maxW / img.width)
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * k)
        c.height = Math.round(img.height * k)
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', 0.8))
      }
      img.src = String(r.result)
    }
    r.readAsDataURL(file)
  })
}
