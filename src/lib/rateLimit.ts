/**
 * In-process rate / quota guards for POST /api/identify.
 * Limits PlantNet key burn from anonymous internet callers.
 * Resets with the isolate; still effective against simple scrapers.
 */

type WindowCounter = {
  count: number
  resetAt: number
}

const PER_IP_WINDOW_MS = 10 * 60 * 1000
const PER_IP_MAX = 8
const GLOBAL_DAY_MAX = 200
const MAX_TRACKED_IPS = 5000

const ipWindows = new Map<string, WindowCounter>()
let globalDayKey = ''
let globalDayCount = 0

function utcDayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

function pruneIps(now: number) {
  if (ipWindows.size < MAX_TRACKED_IPS) return
  for (const [ip, bucket] of ipWindows) {
    if (bucket.resetAt <= now) ipWindows.delete(ip)
    if (ipWindows.size < MAX_TRACKED_IPS * 0.8) break
  }
  // hard cap: drop oldest half if still huge
  if (ipWindows.size >= MAX_TRACKED_IPS) {
    const keys = [...ipWindows.keys()].slice(0, Math.floor(MAX_TRACKED_IPS / 2))
    for (const k of keys) ipWindows.delete(k)
  }
}

export type QuotaDecision =
  | { ok: true }
  | { ok: false; status: 429; message: string; retryAfterSec: number }

/** Check + consume one identify attempt for this caller. */
export function consumeIdentifyQuota(ip: string): QuotaDecision {
  const now = Date.now()
  const day = utcDayKey(now)
  if (day !== globalDayKey) {
    globalDayKey = day
    globalDayCount = 0
  }

  if (globalDayCount >= GLOBAL_DAY_MAX) {
    const tomorrow = Date.UTC(
      Number(day.slice(0, 4)),
      Number(day.slice(5, 7)) - 1,
      Number(day.slice(8, 10)) + 1,
    )
    const retryAfterSec = Math.max(60, Math.ceil((tomorrow - now) / 1000))
    return {
      ok: false,
      status: 429,
      message: '今日识种次数已达上限，请明天再试。',
      retryAfterSec,
    }
  }

  pruneIps(now)
  const key = ip || 'unknown'
  let bucket = ipWindows.get(key)
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + PER_IP_WINDOW_MS }
    ipWindows.set(key, bucket)
  }

  if (bucket.count >= PER_IP_MAX) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    return {
      ok: false,
      status: 429,
      message: '请求过于频繁，请稍后再试。',
      retryAfterSec,
    }
  }

  bucket.count += 1
  globalDayCount += 1
  return { ok: true }
}

export function clientIpFromRequest(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for')
  if (fwd) {
    const first = fwd.split(',')[0]?.trim()
    if (first) return first.slice(0, 128)
  }
  const real = request.headers.get('x-real-ip')?.trim()
  if (real) return real.slice(0, 128)
  return 'unknown'
}

/** Softer quota for free Wikipedia / Wikidata enrichment lookups. */
const ENRICH_PER_IP_WINDOW_MS = 10 * 60 * 1000
const ENRICH_PER_IP_MAX = 30
const enrichIpWindows = new Map<string, WindowCounter>()

export function consumeEnrichQuota(ip: string): QuotaDecision {
  const now = Date.now()
  const key = ip || 'unknown'
  let bucket = enrichIpWindows.get(key)
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + ENRICH_PER_IP_WINDOW_MS }
    enrichIpWindows.set(key, bucket)
  }
  if (bucket.count >= ENRICH_PER_IP_MAX) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
    return {
      ok: false,
      status: 429,
      message: '百科查询过于频繁，请稍后再试。',
      retryAfterSec,
    }
  }
  bucket.count += 1
  return { ok: true }
}

/** Max multipart body we will accept (image + form overhead). */
export const MAX_IDENTIFY_BODY_BYTES = 8 * 1024 * 1024 + 64 * 1024
