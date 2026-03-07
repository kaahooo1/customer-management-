const MAX_SIZE = 800
const JPEG_QUALITY = 0.8

/**
 * 画像ファイルを読み込み、最大辺を MAX_SIZE にリサイズして JPEG data URL で返す（localStorage 用に軽量化）
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('画像ファイルを選択してください。'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      const img = new Image()
      img.onload = () => {
        let w = img.width
        let h = img.height
        if (w > MAX_SIZE || h > MAX_SIZE) {
          if (w > h) {
            h = Math.round((h * MAX_SIZE) / w)
            w = MAX_SIZE
          } else {
            w = Math.round((w * MAX_SIZE) / h)
            h = MAX_SIZE
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(dataUrl)
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        try {
          const result = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
          resolve(result)
        } catch {
          resolve(dataUrl)
        }
      }
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました。'))
      img.src = dataUrl
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
