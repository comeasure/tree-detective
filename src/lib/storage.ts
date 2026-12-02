import type { CartoonTree } from '../data/trees'

const KEY = 'tree-detective-progress-v1'

export type PlantedTree = {
  treeId: string
  plantedAt: number
  reason: 'streak' | 'unlock' | 'first' | 'case'
}

export type Progress = {
  streak: number
  bestStreak: number
  totalCorrect: number
  sessions: number
  unlockedTreeIds: string[]
  planted: PlantedTree[]
  readTopicIds: string[]
  lastPlayedAt: string | null
}

const defaultProgress = (): Progress => ({
  streak: 0,
  bestStreak: 0,
  totalCorrect: 0,
  sessions: 0,
  unlockedTreeIds: [],
  planted: [],
  readTopicIds: [],
  lastPlayedAt: null,
})

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultProgress()
    return { ...defaultProgress(), ...JSON.parse(raw) }
  } catch {
    return defaultProgress()
  }
}

export function saveProgress(p: Progress): void {
  localStorage.setItem(KEY, JSON.stringify(p))
}

export function markTopicRead(topicId: string): Progress {
  const p = loadProgress()
  if (!p.readTopicIds.includes(topicId)) {
    p.readTopicIds = [...p.readTopicIds, topicId]
    saveProgress(p)
  }
  return p
}

function plantNext(
  p: Progress,
  candidates: CartoonTree[],
  reason: PlantedTree['reason'],
): CartoonTree | null {
  const next = candidates.find((t) => !p.planted.some((x) => x.treeId === t.id))
  if (!next) return null
  p.planted = [
    ...p.planted,
    {
      treeId: next.id,
      plantedAt: Date.now(),
      reason,
    },
  ]
  if (!p.unlockedTreeIds.includes(next.id)) {
    p.unlockedTreeIds = [...p.unlockedTreeIds, next.id]
  }
  return next
}

/**
 * 整案结算：阶段 A 线索题 + 树种终局题全部答完后才调用。
 * 不再在第一道叶型题后种树或揭晓树种。
 */
export function settleCase(args: {
  stageACorrectCount: number
  stageATotal: number
  speciesCorrect: boolean
  candidates: CartoonTree[]
}): { progress: Progress; newlyPlanted: CartoonTree | null } {
  const p = loadProgress()
  let newlyPlanted: CartoonTree | null = null

  const clueHits = args.stageACorrectCount + (args.speciesCorrect ? 1 : 0)
  const clueTotal = args.stageATotal + 1
  const majority = clueHits * 2 >= clueTotal

  if (args.speciesCorrect || majority) {
    p.streak += 1
    p.totalCorrect += clueHits
    p.bestStreak = Math.max(p.bestStreak, p.streak)
    newlyPlanted = plantNext(
      p,
      args.candidates,
      p.planted.length === 0 ? 'first' : 'case',
    )
  } else {
    p.streak = 0
  }

  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)
  return { progress: p, newlyPlanted }
}

/** @deprecated per-question rewards — use settleCase after full Stage A + ID */
export function recordAnswer(
  correct: boolean,
  candidates: CartoonTree[],
): { progress: Progress; newlyPlanted: CartoonTree | null } {
  const p = loadProgress()
  let newlyPlanted: CartoonTree | null = null

  if (correct) {
    p.streak += 1
    p.totalCorrect += 1
    p.bestStreak = Math.max(p.bestStreak, p.streak)
    const shouldPlant = p.totalCorrect === 1 || (p.streak > 0 && p.streak % 2 === 0)
    if (shouldPlant) {
      newlyPlanted = plantNext(p, candidates, p.totalCorrect === 1 ? 'first' : 'streak')
    }
  } else {
    p.streak = 0
  }

  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)
  return { progress: p, newlyPlanted }
}

export function startSession(): Progress {
  const p = loadProgress()
  p.sessions += 1
  p.lastPlayedAt = new Date().toISOString()
  saveProgress(p)
  return p
}
