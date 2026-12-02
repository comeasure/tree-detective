import type { CartoonTree } from '../data/trees'

/** Sample a few average greens/browns from a preview image for cartoon planting. */
export async function paletteFromImageUrl(
  imageUrl: string,
): Promise<Pick<CartoonTree, 'canopy' | 'trunk' | 'accent'> | null> {
  try {
    const img = await loadImage(imageUrl)
    const canvas = document.createElement('canvas')
    const size = 48
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, size, size)
    const { data } = ctx.getImageData(0, 0, size, size)

    let gR = 0
    let gG = 0
    let gB = 0
    let gN = 0
    let bR = 0
    let bG = 0
    let bB = 0
    let bN = 0

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]!
      const g = data[i + 1]!
      const b = data[i + 2]!
      const a = data[i + 3]!
      if (a < 128) continue
      // green-ish foliage
      if (g > r + 12 && g > b + 8 && g > 40) {
        gR += r
        gG += g
        gB += b
        gN += 1
      } else if (r > 40 && r >= g && g >= b && r - b > 15) {
        // brown-ish bark/soil
        bR += r
        bG += g
        bB += b
        bN += 1
      }
    }

    const canopy =
      gN > 8
        ? rgbToHex(gR / gN, gG / gN, gB / gN)
        : '#4f8a62'
    const trunk =
      bN > 4
        ? rgbToHex(bR / bN, bG / bN, bB / bN)
        : '#6b5344'
    const accent = lighten(canopy, 0.18)
    return { canopy, trunk, accent }
  } catch {
    return null
  }
}

/** Tiny JPEG data URL for woodland stamp (keeps localStorage small). */
export async function tinyThumbFromImageUrl(imageUrl: string): Promise<string | null> {
  try {
    const img = await loadImage(imageUrl)
    const canvas = document.createElement('canvas')
    const w = 56
    const h = Math.round((img.height / img.width) * w) || 56
    canvas.width = w
    canvas.height = Math.min(72, Math.max(40, h))
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.55)
  } catch {
    return null
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = url
  })
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  )
}

function lighten(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1]!, 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount)
}
