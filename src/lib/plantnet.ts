import { matchSpeciesByScientific, type LeafType } from '../data/species'
import type { RecognitionCandidate, RecognitionResult, VisionHint } from '../data/quizBank'
import { pickZhCommonName } from './zhLabel'

/** Below this, refuse to start a case — ask for a clearer leaf close-up. */
export const PLANTNET_MIN_SCORE = 0.32
/** At or above this, treat the top hit as a stronger (still fallible) reference. */
export const PLANTNET_CONFIDENT_SCORE = 0.55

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

function toCandidate(r: PlantNetResult, index: number): RecognitionCandidate {
  const scientificName =
    r.species.scientificNameWithoutAuthor || r.species.scientificName || `unknown-${index}`
  const commonNames = r.species.commonNames ?? []
  const matched = matchSpeciesByScientific(scientificName, commonNames)
  const nameZh =
    matched?.nameZh ??
    pickZhCommonName(commonNames) ??
    // Never surface English/Latin as the primary Chinese display name
    `未入库候选${index + 1}`
  return {
    id: matched?.id ?? `sci:${scientificName}`,
    nameZh,
    scientificName,
    score: r.score,
    commonNames,
    matched,
  }
}

/**
 * Prefer a library-matched candidate when PlantNet #1 is weak / unmatched
 * and a nearby scored hit maps cleanly — still never treat any hit as gospel.
 */
function pickReferenceCandidate(candidates: RecognitionCandidate[]): RecognitionCandidate | null {
  if (!candidates.length) return null
  const top = candidates[0]!
  if (top.score < PLANTNET_MIN_SCORE) return null

  const matchedNearTop = candidates
    .filter((c) => c.matched && c.score >= PLANTNET_MIN_SCORE)
    .sort((a, b) => b.score - a.score)

  if (top.matched && top.score >= PLANTNET_CONFIDENT_SCORE) return top

  // If #1 is unmatched or soft, prefer a matched candidate within ~12% of top score
  if (matchedNearTop.length) {
    const bestMatched = matchedNearTop[0]!
    if (!top.matched || top.score < PLANTNET_CONFIDENT_SCORE) {
      if (bestMatched.score >= top.score - 0.12) return bestMatched
    }
  }

  return top
}

export function mapPlantNetToRecognition(data: PlantNetResponse): RecognitionResult {
  const candidates: RecognitionCandidate[] = (data.results ?? []).slice(0, 8).map(toCandidate)

  const best = pickReferenceCandidate(candidates)
  if (!best) {
    const topScore = candidates[0] ? Math.round(candidates[0].score * 100) : 0
    return {
      provider: 'plantnet',
      best: null,
      candidates,
      remainingRequests: data.remainingIdentificationRequests,
      message:
        candidates.length === 0
          ? '未能从图片中识别出可靠树种。请改拍一张叶片近景（正面、完整、光线均匀），再试一次。'
          : `识种置信偏低（最高约 ${topScore}%），不足以下定论。请优先补拍叶片近景，或换更清晰的树皮/全株照片后再试。`,
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'plantnet' },
      lowConfidence: true,
    }
  }

  const leafGuess =
    best.matched?.leafType ??
    inferLeafGuess(
      data.results?.find(
        (r) =>
          (r.species.scientificNameWithoutAuthor || r.species.scientificName) === best.scientificName,
      )?.species.family?.scientificNameWithoutAuthor,
      best.scientificName,
    )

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
    lowConfidence: best.score < PLANTNET_CONFIDENT_SCORE,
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
  // Default to leaf — close-up foliage is the most reliable organ for trees
  form.append('organs', args.organ || 'leaf')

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
      message: '未能从图片中识别出可靠树种。请改拍一张叶片近景（正面、完整、光线均匀），再试一次。',
      hint: { leafGuess: 'unknown', greenRatio: 0, brownRatio: 0, mode: 'plantnet' },
      lowConfidence: true,
    }
  }
  return mapPlantNetToRecognition(data)
}
