import type { CartoonTree } from '../data/trees'

const KEY = 'tree-detective-progress-v1'

export type PlantedTree = {
  treeId: string
  plantedAt: number
  reason: 'streak' | 'unlock' | 'first'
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

/** 答对一题：连击 + 可能种树 */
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

    // 每连续 2 题正确，或首次正确 → 种一棵尚未种植的树
    const shouldPlant =
      p.totalCorrect === 1 || (p.streak > 0 && p.streak % 2 === 0)

    if (shouldPlant) {
      const next = candidates.find((t) => !p.planted.some((x) => x.treeId === t.id))
      if (next) {
        p.planted = [
          ...p.planted,
          {
            treeId: next.id,
            plantedAt: Date.now(),
            reason: p.totalCorrect === 1 ? 'first' : 'streak',
          },
        ]
        if (!p.unlockedTreeIds.includes(next.id)) {
          p.unlockedTreeIds = [...p.unlockedTreeIds, next.id]
        }
        newlyPlanted = next
      }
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
