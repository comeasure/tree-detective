import type { CartoonTree } from '../data/trees'

const KEY = 'tree-detective-progress-v2'
const LEGACY_KEY = 'tree-detective-progress-v1'

export type PlantedTree = {
  treeId: string
  plantedAt: number
  reason: 'streak' | 'unlock' | 'first' | 'case'
  /** Display name when tree is case-generated (not from static library) */
  label?: string
  tip?: string
  scientificName?: string
  canopy?: string
  trunk?: string
  accent?: string
  shape?: CartoonTree['shape']
  leafType?: CartoonTree['leafType']
  /** Tiny JPEG data URL from the case photo */
  photoThumb?: string
  /** Human-readable case stamp, e.g. 2026-12-02 13:45 */
  caseStamp?: string
}

export type GroveArchive = {
  monthKey: string
  label: string
  planted: PlantedTree[]
  archivedAt: number
}

export type Progress = {
  streak: number
  bestStreak: number
  totalCorrect: number
  sessions: number
  unlockedTreeIds: string[]
  /** Trees planted in the current calendar month grove */
  planted: PlantedTree[]
  /** Which calendar month `planted` belongs to (YYYY-MM) */
  groveMonthKey: string
  /** Past monthly woodlands */
  archivedGroves: GroveArchive[]
  readTopicIds: string[]
  lastPlayedAt: string | null
}

export function monthKeyFromDate(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export function monthLabel(monthKey: string): string {
  const [ys, ms] = monthKey.split('-')
  const y = Number(ys)
  const m = Number(ms)
  if (!y || !m) return monthKey
  return `${y}年${m}月林地`
}

const defaultProgress = (): Progress => {
  const groveMonthKey = monthKeyFromDate()
  return {
    streak: 0,
    bestStreak: 0,
    totalCorrect: 0,
    sessions: 0,
    unlockedTreeIds: [],
    planted: [],
    groveMonthKey,
    archivedGroves: [],
    readTopicIds: [],
    lastPlayedAt: null,
  }
}

function migrateLegacy(raw: unknown): Progress {
  const base = defaultProgress()
  if (!raw || typeof raw !== 'object') return base
  const old = raw as Partial<Progress> & { planted?: PlantedTree[] }
  const planted = Array.isArray(old.planted) ? old.planted : []
  let groveMonthKey = typeof old.groveMonthKey === 'string' ? old.groveMonthKey : ''
  if (!groveMonthKey && planted.length) {
    groveMonthKey = monthKeyFromDate(new Date(planted[planted.length - 1]!.plantedAt))
  }
  if (!groveMonthKey) groveMonthKey = monthKeyFromDate()

  return {
    ...base,
    streak: Number(old.streak) || 0,
    bestStreak: Number(old.bestStreak) || 0,
    totalCorrect: Number(old.totalCorrect) || 0,
    sessions: Number(old.sessions) || 0,
    unlockedTreeIds: Array.isArray(old.unlockedTreeIds) ? old.unlockedTreeIds : [],
    planted,
    groveMonthKey,
    archivedGroves: Array.isArray(old.archivedGroves) ? old.archivedGroves : [],
    readTopicIds: Array.isArray(old.readTopicIds) ? old.readTopicIds : [],
    lastPlayedAt: old.lastPlayedAt ?? null,
  }
}

/** Rotate current grove into archive when the calendar month changes. */
export function rotateGroveIfNeeded(p: Progress, now = new Date()): Progress {
  const current = monthKeyFromDate(now)
  if (p.groveMonthKey === current) return p

  const next: Progress = { ...p, archivedGroves: [...p.archivedGroves] }
  if (p.planted.length > 0) {
    const already = next.archivedGroves.some((g) => g.monthKey === p.groveMonthKey)
    if (!already) {
      next.archivedGroves = [
        {
          monthKey: p.groveMonthKey,
          label: monthLabel(p.groveMonthKey),
          planted: [...p.planted],
          archivedAt: now.getTime(),
        },
        ...next.archivedGroves,
      ].sort((a, b) => b.monthKey.localeCompare(a.monthKey))
    } else {
      next.archivedGroves = next.archivedGroves.map((g) =>
        g.monthKey === p.groveMonthKey ? { ...g, planted: [...p.planted] } : g,
      )
    }
  }
  next.planted = []
  next.groveMonthKey = current
  return next
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY)
    if (!raw) return defaultProgress()
    const parsed = migrateLegacy(JSON.parse(raw))
    const rotated = rotateGroveIfNeeded(parsed)
    if (
      rotated.groveMonthKey !== parsed.groveMonthKey ||
      rotated.planted !== parsed.planted ||
      rotated.archivedGroves !== parsed.archivedGroves
    ) {
      saveProgress(rotated)
    } else if (!localStorage.getItem(KEY) && localStorage.getItem(LEGACY_KEY)) {
      saveProgress(rotated)
    }
    return rotated
  } catch {
    return defaultProgress()
  }
}

export function saveProgress(p: Progress): void {
  localStorage.setItem(KEY, JSON.stringify(p))
}

export function formatCaseStamp(at = Date.now()): string {
  const d = new Date(at)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${hh}:${mm}`
}

export function markTopicRead(topicId: string): Progress {
  const p = loadProgress()
  if (!p.readTopicIds.includes(topicId)) {
    p.readTopicIds = [...p.readTopicIds, topicId]
    saveProgress(p)
  }
  return p
}

/**
 * Score Stage A + species pick. Planting is deferred to plantCaseTree
 * after the full reading case completes.
 */
export function settleCase(args: {
  stageACorrectCount: number
  stageATotal: number
  speciesCorrect: boolean
}): { progress: Progress; earnedPlant: boolean } {
  const p = loadProgress()

  const clueHits = args.stageACorrectCount + (args.speciesCorrect ? 1 : 0)
  const clueTotal = args.stageATotal + 1
  const majority = clueHits * 2 >= clueTotal
  const earnedPlant = args.speciesCorrect || majority

  if (earnedPlant) {
    p.streak += 1
    p.totalCorrect += clueHits
    p.bestStreak = Math.max(p.bestStreak, p.streak)
  } else {
    p.streak = 0
  }

  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)
  return { progress: p, earnedPlant }
}

export type CasePlantInput = {
  tree: CartoonTree
  scientificName?: string
  photoThumb?: string | null
  /** Always plant on case complete; earnedPlant only affects tip copy upstream */
  force?: boolean
}

/**
 * After Stage B completes: plant one cartoon tree for this case into the
 * current month grove, stamped with date+time.
 */
export function plantCaseTree(args: CasePlantInput): {
  progress: Progress
  newlyPlanted: PlantedTree | null
  cartoon: CartoonTree
} {
  const p = loadProgress()
  const at = Date.now()
  const stamp = formatCaseStamp(at)
  const treeId = `case:${at}:${args.tree.id}`
  const planted: PlantedTree = {
    treeId,
    plantedAt: at,
    reason: p.planted.length === 0 && p.archivedGroves.every((g) => g.planted.length === 0)
      ? 'first'
      : 'case',
    label: args.tree.name,
    tip: args.tree.tip,
    scientificName: args.scientificName,
    canopy: args.tree.canopy,
    trunk: args.tree.trunk,
    accent: args.tree.accent,
    shape: args.tree.shape,
    leafType: args.tree.leafType,
    photoThumb: args.photoThumb || undefined,
    caseStamp: stamp,
  }

  p.planted = [...p.planted, planted]
  if (!p.unlockedTreeIds.includes(args.tree.id)) {
    p.unlockedTreeIds = [...p.unlockedTreeIds, args.tree.id]
  }
  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)

  return {
    progress: p,
    newlyPlanted: planted,
    cartoon: {
      ...args.tree,
      id: treeId,
      name: args.tree.name,
      tip: `${args.tree.tip} · ${stamp}`,
    },
  }
}

/** Resolve a planted entry to a CartoonTree for rendering. */
export function plantedAsCartoon(
  planted: PlantedTree,
  library: CartoonTree[],
): CartoonTree {
  if (planted.canopy && planted.trunk && planted.accent && planted.shape) {
    return {
      id: planted.treeId,
      name: planted.label || planted.treeId,
      tip: planted.tip || '',
      leafType: planted.leafType || 'either',
      canopy: planted.canopy,
      trunk: planted.trunk,
      accent: planted.accent,
      shape: planted.shape,
    }
  }
  const lib = library.find((t) => t.id === planted.treeId)
  if (lib) return lib
  return {
    id: planted.treeId,
    name: planted.label || '未知树',
    tip: planted.tip || '',
    leafType: planted.leafType || 'either',
    canopy: '#4f8a62',
    trunk: '#6b5344',
    accent: '#6fad7e',
    shape: 'round',
  }
}

/** @deprecated per-question rewards — use settleCase + plantCaseTree */
export function recordAnswer(
  correct: boolean,
  _candidates: CartoonTree[],
): { progress: Progress; newlyPlanted: CartoonTree | null } {
  const p = loadProgress()
  if (correct) {
    p.streak += 1
    p.totalCorrect += 1
    p.bestStreak = Math.max(p.bestStreak, p.streak)
  } else {
    p.streak = 0
  }
  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)
  return { progress: p, newlyPlanted: null }
}

export function startSession(): Progress {
  const p = loadProgress()
  p.sessions += 1
  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)
  return p
}

export function listBrowsableGroves(p: Progress): Array<{
  monthKey: string
  label: string
  planted: PlantedTree[]
  isCurrent: boolean
}> {
  const current = {
    monthKey: p.groveMonthKey,
    label: monthLabel(p.groveMonthKey),
    planted: p.planted,
    isCurrent: true,
  }
  const archives = p.archivedGroves.map((g) => ({
    monthKey: g.monthKey,
    label: g.label || monthLabel(g.monthKey),
    planted: g.planted,
    isCurrent: false,
  }))
  return [current, ...archives].sort((a, b) => b.monthKey.localeCompare(a.monthKey))
}
