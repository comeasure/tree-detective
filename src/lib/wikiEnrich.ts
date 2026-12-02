import type { SpeciesRevealFacts } from '../data/quizBank'
import { isZhCommonLabel, pickZhCommonName } from './zhLabel'

const UA = 'TreeDetective/1.0 (https://tree-detective.apps.grok.bot; educational plant ID)'

type WdSearchHit = {
  id: string
  label?: string
  description?: string
  match?: { type?: string; text?: string }
  aliases?: string[]
}

type WdEntity = {
  id: string
  labels?: Record<string, { value: string }>
  aliases?: Record<string, Array<{ value: string }>>
  descriptions?: Record<string, { value: string }>
  sitelinks?: Record<string, { title: string }>
  claims?: Record<
    string,
    Array<{
      mainsnak?: {
        datavalue?: {
          value?:
            | string
            | {
                id?: string
              }
        }
      }
    }>
  >
}

export type WikiEnrichResult = SpeciesRevealFacts & {
  source: 'wikidata' | 'wikipedia' | 'fallback'
  wikidataId?: string
}

type CacheEntry = { at: number; value: WikiEnrichResult }
const memoryCache = new Map<string, CacheEntry>()
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const CACHE_MAX = 400

export function normalizeScientificName(raw: string): string {
  return raw
    .replace(/×/g, 'x')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^,+|,+$/g, '')
}

function cacheGet(key: string): WikiEnrichResult | null {
  const hit = memoryCache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    memoryCache.delete(key)
    return null
  }
  return hit.value
}

function cacheSet(key: string, value: WikiEnrichResult) {
  if (memoryCache.size >= CACHE_MAX) {
    const drop = [...memoryCache.keys()].slice(0, Math.floor(CACHE_MAX / 4))
    for (const k of drop) memoryCache.delete(k)
  }
  memoryCache.set(key, { at: Date.now(), value })
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'User-Agent': UA,
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

function labelOf(entity: WdEntity | null | undefined, langs: string[]): string | null {
  if (!entity?.labels) return null
  for (const lang of langs) {
    const v = entity.labels[lang]?.value?.trim()
    if (v) return v
  }
  return null
}

function aliasesOf(entity: WdEntity | null | undefined, langs: string[]): string[] {
  if (!entity?.aliases) return []
  const out: string[] = []
  for (const lang of langs) {
    for (const a of entity.aliases[lang] ?? []) {
      const v = a.value?.trim()
      if (v && !out.includes(v)) out.push(v)
    }
  }
  return out
}

function claimEntityIds(entity: WdEntity, prop: string): string[] {
  const claims = entity.claims?.[prop] ?? []
  const ids: string[] = []
  for (const c of claims) {
    const id = (c.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id
    if (id) ids.push(id)
  }
  return ids
}

function claimString(entity: WdEntity, prop: string): string | null {
  const first = entity.claims?.[prop]?.[0]
  const v = first?.mainsnak?.datavalue?.value
  return typeof v === 'string' ? v : null
}

async function convertZhVariant(text: string, variant: 'zh-hans' | 'zh-hant'): Promise<string> {
  const t = text.trim()
  if (!t) return t
  const url = new URL('https://zh.wikipedia.org/w/api.php')
  url.searchParams.set('action', 'parse')
  url.searchParams.set('text', t)
  url.searchParams.set('contentmodel', 'wikitext')
  url.searchParams.set('prop', 'text')
  url.searchParams.set('disablelimitreport', '1')
  url.searchParams.set('format', 'json')
  url.searchParams.set('variant', variant)
  const data = await fetchJson<{ parse?: { text?: { ['*']?: string } } }>(url.toString())
  const html = data?.parse?.text?.['*'] ?? ''
  const plain = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  return plain || t
}

async function wikiSummary(
  lang: 'zh' | 'en',
  title: string,
): Promise<{ title: string; description?: string; extract?: string } | null> {
  const enc = encodeURIComponent(title.replace(/ /g, '_'))
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${enc}`
  const data = await fetchJson<{
    title?: string
    description?: string
    extract?: string
    type?: string
  }>(url)
  if (!data || data.type === 'disambiguation') return null
  if (!data.title) return null
  return {
    title: data.title,
    description: data.description,
    extract: data.extract,
  }
}

async function searchZhTitleByLatin(scientificName: string): Promise<string | null> {
  const url = new URL('https://zh.wikipedia.org/w/api.php')
  url.searchParams.set('action', 'query')
  url.searchParams.set('list', 'search')
  url.searchParams.set('srsearch', scientificName)
  url.searchParams.set('srlimit', '5')
  url.searchParams.set('format', 'json')
  const data = await fetchJson<{
    query?: { search?: Array<{ title: string; snippet?: string }> }
  }>(url.toString())
  const hits = data?.query?.search ?? []
  const sci = scientificName.toLowerCase()
  for (const hit of hits) {
    const snip = (hit.snippet ?? '').replace(/<[^>]+>/g, '').toLowerCase()
    if (snip.includes(sci) || hit.title.toLowerCase().includes(sci)) return hit.title
  }
  return hits[0]?.title ?? null
}

async function getEntities(ids: string[]): Promise<Record<string, WdEntity>> {
  const uniq = [...new Set(ids.filter(Boolean))].slice(0, 8)
  if (!uniq.length) return {}
  const url = new URL('https://www.wikidata.org/w/api.php')
  url.searchParams.set('action', 'wbgetentities')
  url.searchParams.set('ids', uniq.join('|'))
  url.searchParams.set('props', 'labels|aliases|descriptions|sitelinks|claims')
  url.searchParams.set('languages', 'zh|zh-cn|zh-tw|zh-hant|zh-hk|en|en-gb')
  url.searchParams.set('format', 'json')
  const data = await fetchJson<{ entities?: Record<string, WdEntity> }>(url.toString())
  return data?.entities ?? {}
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[。！？.!?])\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function shorten(text: string, max = 90): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

function englishCommonName(entity: WdEntity, scientificName: string): string {
  const aliases = aliasesOf(entity, ['en', 'en-gb'])
  const nonLatin = aliases.find((a) => !/^([A-Z][a-z]+(\s+x?\s*[a-z]+)+)$/.test(a) && /[A-Za-z]/.test(a))
  if (nonLatin) return nonLatin
  const enLabel = labelOf(entity, ['en', 'en-gb'])
  if (enLabel && enLabel.toLowerCase() !== scientificName.toLowerCase()) return enLabel
  return aliases[0] || enLabel || '—'
}

function fallbackFacts(
  scientificName: string,
  nameZhHint?: string | null,
): WikiEnrichResult {
  return {
    nameZh: nameZhHint && isZhCommonLabel(nameZhHint) ? nameZhHint : scientificName,
    aliasesZh: [],
    nameTraditional: '—',
    nameEn: '—',
    scientificName,
    taxon: '种属待核对',
    habit: '百科暂不可用，请结合实地观察判断立地与习性。',
    features: '请优先核对叶片形态、着生方式与树皮纹理。',
    source: 'fallback',
  }
}

/**
 * Enrich unknown species by Latin/scientific name via Wikidata + Wikipedia.
 * Prefer Chinese wiki / labels; fall back to English; never throws.
 */
export async function enrichSpeciesFromWiki(args: {
  scientificName: string
  nameZhHint?: string | null
  commonNames?: string[]
}): Promise<WikiEnrichResult> {
  const scientificName = normalizeScientificName(args.scientificName)
  if (!scientificName) return fallbackFacts(args.scientificName || 'unknown', args.nameZhHint)

  const cacheKey = scientificName.toLowerCase()
  const cached = cacheGet(cacheKey)
  if (cached) return { ...cached }

  try {
    const searchUrl = new URL('https://www.wikidata.org/w/api.php')
    searchUrl.searchParams.set('action', 'wbsearchentities')
    searchUrl.searchParams.set('search', scientificName)
    searchUrl.searchParams.set('language', 'en')
    searchUrl.searchParams.set('uselang', 'zh')
    searchUrl.searchParams.set('type', 'item')
    searchUrl.searchParams.set('limit', '5')
    searchUrl.searchParams.set('format', 'json')

    const search = await fetchJson<{ search?: WdSearchHit[] }>(searchUrl.toString())
    const hits = search?.search ?? []
    const preferred =
      hits.find(
        (h) =>
          (h.match?.text || '').toLowerCase() === scientificName.toLowerCase() ||
          (h.aliases ?? []).some((a) => a.toLowerCase() === scientificName.toLowerCase()) ||
          (h.label || '').toLowerCase() === scientificName.toLowerCase(),
      ) ?? hits[0]

    let entityId = preferred?.id
    let entities: Record<string, WdEntity> = {}
    if (entityId) {
      entities = await getEntities([entityId])
    }

    let entity = entityId ? entities[entityId] : null

    // Confirm P225 taxon name when present
    if (entity) {
      const taxonName = claimString(entity, 'P225')
      if (
        taxonName &&
        normalizeScientificName(taxonName).toLowerCase() !== scientificName.toLowerCase() &&
        !scientificName.toLowerCase().startsWith(normalizeScientificName(taxonName).toLowerCase())
      ) {
        // keep anyway if search matched well; still prefer claimed latin when close
      }
      if (taxonName) {
        // prefer canonical latin from Wikidata
      }
    }

    const zhTitle =
      entity?.sitelinks?.zhwiki?.title ?? (await searchZhTitleByLatin(scientificName))
    const enTitle = entity?.sitelinks?.enwiki?.title ?? scientificName

    const [zhSummary, enSummary] = await Promise.all([
      zhTitle ? wikiSummary('zh', zhTitle) : Promise.resolve(null),
      wikiSummary('en', enTitle),
    ])

    // Parent taxa for 种属
    const parentIds = entity ? claimEntityIds(entity, 'P171') : []
    const parentEntities = parentIds.length ? await getEntities(parentIds) : {}
    const genusEntity = parentIds[0] ? parentEntities[parentIds[0]!] : null
    let familyEntity: WdEntity | null = null
    if (genusEntity) {
      const familyIds = claimEntityIds(genusEntity, 'P171')
      if (familyIds[0]) {
        const fams = await getEntities([familyIds[0]])
        familyEntity = fams[familyIds[0]!] ?? null
      }
    }

    const latin =
      (entity && claimString(entity, 'P225')) ||
      scientificName

    const rawZh =
      pickZhCommonName(args.commonNames, args.nameZhHint) ||
      labelOf(entity, ['zh-cn', 'zh', 'zh-sg']) ||
      (zhSummary?.title && isZhCommonLabel(zhSummary.title) ? zhSummary.title : null) ||
      preferred?.label ||
      null

    const nameZh =
      (rawZh && isZhCommonLabel(rawZh) ? rawZh : null) ||
      (args.nameZhHint && isZhCommonLabel(args.nameZhHint) ? args.nameZhHint : null) ||
      latin

    const aliasCandidates = [
      ...aliasesOf(entity, ['zh-cn', 'zh']),
      ...(preferred?.aliases ?? []).filter((a) => isZhCommonLabel(a)),
    ].filter((a) => a !== nameZh && isZhCommonLabel(a))

    const aliasesZh = [...new Set(aliasCandidates)].slice(0, 6)

    let nameTraditional =
      labelOf(entity, ['zh-hant', 'zh-tw', 'zh-hk']) ||
      (isZhCommonLabel(nameZh) ? await convertZhVariant(nameZh, 'zh-hant') : '—')
    if (!nameTraditional || nameTraditional === nameZh) {
      // still OK if characters identical; keep value
      nameTraditional = nameTraditional || '—'
    }

    const nameEn = entity ? englishCommonName(entity, latin) : enSummary?.description || '—'

    const genusZh =
      labelOf(genusEntity, ['zh-cn', 'zh', 'zh-tw']) ||
      (zhSummary?.description?.match(/([\u4e00-\u9fff]{1,8}属)/)?.[1] ?? null)
    const familyZh =
      labelOf(familyEntity, ['zh-cn', 'zh', 'zh-tw']) ||
      (zhSummary?.description?.match(/([\u4e00-\u9fff]{1,8}科)/)?.[1] ?? null)

    const taxonParts = [familyZh, genusZh].filter(Boolean)
    const taxon =
      taxonParts.length > 0
        ? taxonParts.join(' · ')
        : zhSummary?.description ||
          entity?.descriptions?.zh?.value ||
          enSummary?.description ||
          '种属待核对'

    const rawExtract = zhSummary?.extract || enSummary?.extract || ''
    const extract =
      zhSummary?.extract && /[\u4e00-\u9fff]/.test(rawExtract)
        ? await convertZhVariant(rawExtract, 'zh-hans')
        : rawExtract
    const sentences = splitSentences(extract)
    const descHabitRaw =
      entity?.descriptions?.zh?.value ||
      zhSummary?.description ||
      entity?.descriptions?.en?.value ||
      enSummary?.description ||
      ''
    const descHabit =
      descHabitRaw && /[\u4e00-\u9fff]/.test(descHabitRaw)
        ? await convertZhVariant(descHabitRaw, 'zh-hans')
        : descHabitRaw

    const habit = shorten(
      sentences[0] ||
        (descHabit ? `${nameZh}：${descHabit}` : '') ||
        '资料有限，请结合实地观察判断立地与习性。',
      100,
    )
    const features = shorten(
      sentences[1] ||
        sentences[0] ||
        '请优先核对叶片形态、着生方式与树皮纹理。',
      100,
    )

    const result: WikiEnrichResult = {
      nameZh: isZhCommonLabel(nameZh) ? await convertZhVariant(nameZh, 'zh-hans') : nameZh,
      aliasesZh,
      nameTraditional: nameTraditional || '—',
      nameEn: nameEn || '—',
      scientificName: latin,
      taxon,
      habit,
      features,
      source: entity || zhSummary || enSummary ? (entity ? 'wikidata' : 'wikipedia') : 'fallback',
      wikidataId: entity?.id,
    }

    // If both wiki sources failed hard, mark fallback
    if (!entity && !zhSummary && !enSummary) {
      const fb = fallbackFacts(latin, args.nameZhHint)
      cacheSet(cacheKey, fb)
      return fb
    }

    cacheSet(cacheKey, result)
    return result
  } catch {
    const fb = fallbackFacts(scientificName, args.nameZhHint)
    cacheSet(cacheKey, fb)
    return fb
  }
}
