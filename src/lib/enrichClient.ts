import type { SpeciesRevealFacts } from '../data/quizBank'

const CACHE_KEY = 'tree-detective-enrich-v1'

type CacheBag = Record<
  string,
  {
    at: number
    facts: SpeciesRevealFacts & { source?: string }
  }
>

const TTL_MS = 30 * 24 * 60 * 60 * 1000

function readCache(): CacheBag {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as CacheBag
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeCache(bag: CacheBag) {
  try {
    const entries = Object.entries(bag)
    const trimmed =
      entries.length > 80
        ? Object.fromEntries(entries.sort((a, b) => b[1].at - a[1].at).slice(0, 60))
        : bag
    localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed))
  } catch {
    // quota / private mode — ignore
  }
}

export function cacheKeyForScientific(scientificName: string): string {
  return scientificName.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function getCachedEnrichment(
  scientificName: string,
): (SpeciesRevealFacts & { source?: string }) | null {
  const key = cacheKeyForScientific(scientificName)
  const bag = readCache()
  const hit = bag[key]
  if (!hit) return null
  if (Date.now() - hit.at > TTL_MS) {
    delete bag[key]
    writeCache(bag)
    return null
  }
  return hit.facts
}

export function setCachedEnrichment(
  scientificName: string,
  facts: SpeciesRevealFacts & { source?: string },
) {
  const key = cacheKeyForScientific(scientificName)
  const bag = readCache()
  bag[key] = { at: Date.now(), facts }
  writeCache(bag)
}

export type EnrichApiResult = SpeciesRevealFacts & {
  ok: boolean
  source: 'wikidata' | 'wikipedia' | 'fallback' | 'local'
  wikidataId?: string
}

/** Client helper: localStorage cache → GET /api/enrich. Never throws. */
export async function fetchSpeciesEnrichment(args: {
  scientificName: string
  nameZh?: string | null
  commonNames?: string[]
}): Promise<EnrichApiResult> {
  const sci = args.scientificName.trim()
  const cached = getCachedEnrichment(sci)
  if (cached && cached.habit && cached.habit !== '资料不足，请结合实地观察判断立地与习性。') {
    return { ...cached, ok: true, source: (cached.source as EnrichApiResult['source']) || 'local' }
  }

  try {
    const url = new URL('/api/enrich', window.location.origin)
    url.searchParams.set('scientificName', sci)
    if (args.nameZh) url.searchParams.set('nameZh', args.nameZh)
    if (args.commonNames?.length) {
      url.searchParams.set('commonNames', args.commonNames.slice(0, 8).join('|'))
    }
    const res = await fetch(url.toString())
    const data = (await res.json()) as EnrichApiResult
    if (data?.scientificName) {
      setCachedEnrichment(sci, data)
    }
    return data
  } catch {
    if (cached) return { ...cached, ok: false, source: 'local' }
    return {
      ok: false,
      source: 'fallback',
      nameZh: args.nameZh || sci,
      aliasesZh: [],
      nameTraditional: '—',
      nameEn: '—',
      scientificName: sci,
      taxon: '种属待核对',
      habit: '百科暂不可用，请结合实地观察判断立地与习性。',
      features: '请优先核对叶片形态、着生方式与树皮纹理。',
    }
  }
}
