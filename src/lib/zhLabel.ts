/** Prefer Simplified Chinese common-name labels for quiz / display. */

const CJK = /[\u4e00-\u9fff]/
const LATIN = /[A-Za-z]/

/** True when the string is a usable Simplified Chinese label (CJK, no Latin/pinyin). */
export function isZhCommonLabel(value: string | null | undefined): boolean {
  const s = (value ?? '').trim()
  if (!s) return false
  if (!CJK.test(s)) return false
  if (LATIN.test(s)) return false
  return true
}

/** First Chinese common name from PlantNet (or similar) lists; skip English / Latin. */
export function pickZhCommonName(
  commonNames: string[] | null | undefined,
  fallbackZh?: string | null,
): string | null {
  if (fallbackZh && isZhCommonLabel(fallbackZh)) return fallbackZh.trim()
  for (const name of commonNames ?? []) {
    if (isZhCommonLabel(name)) return name.trim()
  }
  return null
}

/** Strip Latin / parentheses clutter for short quiz option labels when needed. */
export function shortZhOptionLabel(label: string): string {
  const s = label.trim()
  // Prefer the name inside full-width or half-width parentheses when present: 二球悬铃木（法国梧桐）→ 法国梧桐
  const inner = s.match(/[（(]([^）)]+)[）)]/)
  if (inner && isZhCommonLabel(inner[1]!)) return inner[1]!.trim()
  return s
}
