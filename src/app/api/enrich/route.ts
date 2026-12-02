import type { SpeciesRevealFacts } from '../../../data/quizBank'
import {
  clientIpFromRequest,
  consumeEnrichQuota,
} from '../../../lib/rateLimit'
import { enrichSpeciesFromWiki, normalizeScientificName } from '../../../lib/wikiEnrich'

export const runtime = 'nodejs'

type EnrichResponse = SpeciesRevealFacts & {
  source: 'wikidata' | 'wikipedia' | 'fallback' | 'local'
  wikidataId?: string
  ok: boolean
}

function json(body: EnrichResponse, status = 200, headers?: HeadersInit) {
  return Response.json(body, { status, headers })
}

export async function GET(request: Request) {
  const quota = consumeEnrichQuota(clientIpFromRequest(request))
  if (!quota.ok) {
    return json(
      {
        ok: false,
        source: 'fallback',
        nameZh: '—',
        aliasesZh: [],
        nameTraditional: '—',
        nameEn: '—',
        scientificName: '',
        taxon: '种属待核对',
        habit: quota.message,
        features: '请稍后再试。',
      },
      quota.status,
      { 'Retry-After': String(quota.retryAfterSec) },
    )
  }

  const url = new URL(request.url)
  const scientificName = normalizeScientificName(url.searchParams.get('scientificName') || '')
  const nameZhHint = url.searchParams.get('nameZh') || undefined
  const commonNames = (url.searchParams.get('commonNames') || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)

  if (!scientificName) {
    return json(
      {
        ok: false,
        source: 'fallback',
        nameZh: nameZhHint || '—',
        aliasesZh: [],
        nameTraditional: '—',
        nameEn: '—',
        scientificName: '',
        taxon: '种属待核对',
        habit: '缺少拉丁名，无法查询百科。',
        features: '请优先核对叶片形态、着生方式与树皮纹理。',
      },
      400,
    )
  }

  const enriched = await enrichSpeciesFromWiki({
    scientificName,
    nameZhHint,
    commonNames,
  })

  return json(
    {
      ok: enriched.source !== 'fallback',
      ...enriched,
    },
    200,
    {
      'Cache-Control': 'public, max-age=86400',
    },
  )
}
