import { matchSpeciesByScientific, type LeafType } from '../data/species'
import type { RecognitionCandidate, RecognitionResult, VisionHint } from '../data/quizBank'

type PlantNetSpecies = {
  scientificNameWithoutAuthor?: string
  scientificName?: string
  commonNames?: string[]
  family?: { scientificNameWithoutAuthor?: string }
}

type PlantNetResult = {
  score: number
  species: PlantNetSpecies
}

type PlantNetResponse = {
  results?: PlantNetResult[]
  remainingIdentificationRequests?: number
}

function inferLeafGuess(family?: string, scientific?: string): LeafType | 'unknown' {
  const f = (family ?? '').toLowerCase()
  const s = (scientific ?? '').toLowerCase()
  const needleFamilies = ['pinaceae', 'cupressaceae', 'taxaceae', 'araucariaceae', 'podocarpaceae']
  const needleGenera = ['pinus', 'cedrus', 'abies', 'picea', 'larix', 'cunninghamia', 'metasequoia', 'taxodium', 'platycladus', 'juniperus', 'cupressus', 'thuja', 'cryptomeria']
  if (needleFamilies.some((x) => f.includes(x))) return 'needle'
  if (needleGenera.some((g) => s.startsWith(g))) return 'needle'
  if (s || f) return 'broad'
  return 'unknown'
}

export function mapPlantNetToRecognition(data: PlantNetResponse): RecognitionResult {
  const candidates: RecognitionCandidate[] = (data.results ?? []).slice(0, 8).map((r, index) => {
    const scientificName =
      r.species.scientificNameWithoutAuthor || r.species.scientificName || `unknown-${index}`
    const commonNames = r.species.commonNames ?? []
    const matched = matchSpeciesByScientific(scientificName, commonNames)
    return {
      id: matched?.id ?? `sci:${scientificName}`,
      nameZh: matched?.nameZh ?? commonNames[0] ?? scientificName,
      scientificName,
      score: r.score,
      commonNames,
      matched,
    }
  })

  const best = candidates[0] ?? null
  const leafGuess = best
    ? best.matched?.leafType ??
      inferLeafGuess(data.results?.[0]?.species.family?.scientificNameWithoutAuthor, best.scientificName)
    : 'unknown'

  const hint: VisionHint = {
    leafGuess,
    greenRatio: 0,
    brownRatio: 0,
    mode: 'plantnet',
  }

  return {
    provider: 'plantnet',
    best,
    candidates,
    remainingRequests: data.remainingIdentificationRequests,
    hint,
  }
}

/**
 * Server-side PlantNet identify. Key never leaves the server.
 * Caller must pass an already re-encoded image (no EXIF) — see stripImageMetadata.
 */
export async function identifyWithPlantNet(args: {
  apiKey: string
  image: Blob
  filename?: string
  organ?: string
}): Promise<RecognitionResult> {
  const form = new FormData()
  // Prefer a neutral filename; never forward the original phone filename
  form.append('images', args.image, args.filename || 'tree.jpg')
  form.append('organs', args.organ || 'auto')

  const url = new URL('https://my-api.plantnet.org/v2/identify/all')
  url.searchParams.set('api-key', args.apiKey)
  url.searchParams.set('lang', 'zh')
  url.searchParams.set('include-related-images', 'false')

  const res = await fetch(url, { method: 'POST', body: form })
  if (res.status === 401 || res.status === 403) {
    return {
      provider: 'unavailable',
      best: null,
      candidates: [],
      message: 'PlantNet 密钥无效或未授权，请检查 PLANTNET_API_KEY。',
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
    }
  }
  if (res.status === 429) {
    return {
      provider: 'unavailable',
      best: null,
      candidates: [],
      message: '今日 PlantNet 免费额度已用尽，请稍后再试。',
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
    }
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    return {
      provider: 'unavailable',
      best: null,
      candidates: [],
      message: `PlantNet 识别失败（${res.status}）${text ? `: ${text.slice(0, 120)}` : ''}`,
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'teaching' },
    }
  }

  const data = (await res.json()) as PlantNetResponse
  if (!data.results?.length) {
    return {
      provider: 'plantnet',
      best: null,
      candidates: [],
      remainingRequests: data.remainingIdentificationRequests,
      message: '未能从图片中识别出可靠树种，请换一张更清晰的叶片/树皮/全株照片。',
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'plantnet' },
    }
  }
  return mapPlantNetToRecognition(data)
}
