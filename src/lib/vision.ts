import type { VisionHint } from '../data/quizBank'

/**
 * 浏览器端启发式视觉分析。
 * 无真实 Vision API 时走教学模式；若未来绑定密钥，可在此接入真实模型。
 */
export async function analyzeTreeImage(file: File): Promise<{
  hint: VisionHint
  previewUrl: string
}> {
  const previewUrl = URL.createObjectURL(file)

  // 可选：真实 API（仅当构建时注入了非空端点；本地默认教学）
  const apiBase = import.meta.env.VITE_VISION_API_URL as string | undefined
  if (apiBase) {
    try {
      // 真实接入点占位：密钥由宿主注入，绝不写入仓库
      const form = new FormData()
      form.append('image', file)
      const res = await fetch(`${apiBase}/analyze`, { method: 'POST', body: form })
      if (res.ok) {
        const data = (await res.json()) as {
          leafGuess?: VisionHint['leafGuess']
          greenRatio?: number
          brownRatio?: number
        }
        return {
          previewUrl,
          hint: {
            leafGuess: data.leafGuess ?? 'unknown',
            greenRatio: data.greenRatio ?? 0,
            brownRatio: data.brownRatio ?? 0,
            mode: 'heuristic',
          },
        }
      }
    } catch {
      // fall through to teaching heuristics
    }
  }

  const hint = await heuristicFromImage(previewUrl)
  return { previewUrl, hint }
}

async function heuristicFromImage(url: string): Promise<VisionHint> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const size = 64
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve({
          leafGuess: 'unknown',
          greenRatio: 0,
          brownRatio: 0,
          mode: 'teaching',
        })
        return
      }
      ctx.drawImage(img, 0, 0, size, size)
      const { data } = ctx.getImageData(0, 0, size, size)

      let green = 0
      let brown = 0
      let coolDark = 0
      let total = 0

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const a = data[i + 3]
        if (a < 20) continue
        total++
        // 绿色植被
        if (g > r + 12 && g > b + 8 && g > 60) green++
        // 树干/土壤棕
        if (r > 60 && r > g && g > b && r - b > 20 && g < 160) brown++
        // 偏暗冷绿（针叶林常见更深的墨绿）
        if (g > r && g > b && g < 120 && g > 40) coolDark++
      }

      const greenRatio = total ? green / total : 0
      const brownRatio = total ? brown / total : 0
      const coolRatio = total ? coolDark / total : 0

      let leafGuess: VisionHint['leafGuess'] = 'unknown'
      if (greenRatio > 0.12) {
        // 更深冷绿 + 相对少「亮叶绿」→ 偏针叶猜测
        leafGuess = coolRatio > greenRatio * 0.45 ? 'needle' : 'broad'
      }

      resolve({
        leafGuess,
        greenRatio,
        brownRatio,
        mode: 'teaching',
      })
    }
    img.onerror = () =>
      resolve({
        leafGuess: 'unknown',
        greenRatio: 0,
        brownRatio: 0,
        mode: 'teaching',
      })
    img.src = url
  })
}
