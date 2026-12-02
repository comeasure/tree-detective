import type { RecognitionResult, VisionHint } from '../data/quizBank'

/**
 * 上传图片 → 服务端 /api/identify（PlantNet）→ 识种结果。
 * 密钥只存在于服务端 PLANTNET_API_KEY，不会进入前端包。
 */
async function canDecodeImage(file: File): Promise<boolean> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file)
      bmp.close()
      return true
    } catch {
      return false
    }
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(true)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(false)
    }
    img.src = url
  })
}

export async function analyzeTreeImage(file: File): Promise<{
  recognition: RecognitionResult
  previewUrl: string
  hint: VisionHint
}> {
  const previewUrl = URL.createObjectURL(file)

  const decodable = await canDecodeImage(file)
  if (!decodable) {
    return {
      previewUrl,
      recognition: {
        provider: 'unavailable',
        best: null,
        candidates: [],
        message: '无法解码该图片（可能已损坏或不是有效图像），请换一张清晰照片。',
        hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
      },
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
    }
  }

  const form = new FormData()
  form.append('image', file)
  // Prefer leaf organ — close-up foliage is the most reliable cue for trees
  form.append('organ', 'leaf')

  try {
    const res = await fetch('/api/identify', { method: 'POST', body: form })
    let data: RecognitionResult
    try {
      data = (await res.json()) as RecognitionResult
    } catch {
      data = {
        provider: 'unavailable',
        best: null,
        candidates: [],
        message: `识种服务返回异常（HTTP ${res.status}）。`,
        hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
      }
    }
    if (!data.hint) {
      data.hint = { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' }
    }
    return {
      previewUrl,
      recognition: data,
      hint: data.hint,
    }
  } catch {
    const recognition: RecognitionResult = {
      provider: 'unavailable',
      best: null,
      candidates: [],
      message: '无法连接识种服务，请检查网络后重试。',
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
    }
    return { previewUrl, recognition, hint: recognition.hint }
  }
}
