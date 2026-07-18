const MAX_SIZE = 1280
const QUALITY = 0.82

export function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const src = e.target?.result
      if (typeof src !== 'string') {
        reject(new Error('Failed to read image'))
        return
      }

      const img = new Image()
      img.onload = () => {
        const { width, height } = img
        let w = width
        let h = height

        if (w > MAX_SIZE || h > MAX_SIZE) {
          if (w > h) {
            h = Math.round((h / w) * MAX_SIZE)
            w = MAX_SIZE
          } else {
            w = Math.round((w / h) * MAX_SIZE)
            h = MAX_SIZE
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas not supported'))
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', QUALITY))
      }
      img.onerror = reject
      img.src = src
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
