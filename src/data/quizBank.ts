import {
  speciesLibrary,
  speciesAsCartoon,
  speciesRevealFacts,
  type BarkType,
  type Branching,
  type LeafType,
  type SpeciesProfile,
  type TreeForm,
} from './species'
import type { CartoonTree } from './trees'
import { isZhCommonLabel, shortZhOptionLabel } from '../lib/zhLabel'

export type QuizOption = {
  id: string
  label: string
}

export type QuizQuestion = {
  id: string
  prompt: string
  options: QuizOption[]
  answerId: string
  /** mid-quiz tip: observation skill only — never name a species */
  explain: string
  topicId: string
  tags?: string[]
}

/** Stage B：个性阅读——无绝对正确答案 */
export type SoftQuestion = {
  id: string
  prompt: string
  kind: 'choice' | 'text'
  options?: QuizOption[]
  reflection: string
  placeholder?: string
}

export type VisionHint = {
  leafGuess: LeafType | 'unknown'
  greenRatio: number
  brownRatio: number
  mode: 'plantnet' | 'heuristic' | 'teaching'
}

export type RecognitionCandidate = {
  id: string
  nameZh: string
  scientificName: string
  score: number
  commonNames: string[]
  matched: SpeciesProfile | null
}

export type RecognitionResult = {
  provider: 'plantnet' | 'unavailable'
  best: RecognitionCandidate | null
  candidates: RecognitionCandidate[]
  remainingRequests?: number
  message?: string
  hint: VisionHint
  /** Top hit below confident threshold — still usable as a soft reference */
  lowConfidence?: boolean
}

export type SpeciesRevealFacts = {
  nameZh: string
  aliasesZh: string[]
  nameTraditional: string
  nameEn: string
  scientificName: string
  taxon: string
  habit: string
  features: string
}

const leafLabels: Record<LeafType | 'unclear', string> = {
  broad: '阔叶（叶片较宽扁）',
  needle: '针叶（细长如针、条形或鳞片）',
  unclear: '看不清叶子，先跳过',
}

const formLabels: Record<TreeForm | 'irregular', string> = {
  cone: '塔形 / 圆锥形',
  round: '伞形 / 圆球形',
  column: '柱形 / 窄长形',
  fan: '扇形 / 开展形',
  oval: '卵形 / 椭圆形树冠',
  weeping: '枝条下垂（垂枝形）',
  irregular: '不规则、偏冠或修剪过',
}

const barkLabels: Record<BarkType | 'hidden', string> = {
  smooth: '较光滑或浅裂',
  furrowed: '深纵裂、粗糙',
  patchy: '斑驳、片状脱落',
  exfoliating: '薄片状剥落',
  corky: '木栓质、厚而软裂',
  hidden: '被叶子挡住，看不清',
}

const branchLabels: Record<Branching | 'unclear', string> = {
  opposite: '对生（左右成对）',
  alternate: '互生（左右交错）',
  whorled: '轮生（同层多枝）',
  unclear: '角度或距离看不清',
}

function shuffleStable<T extends { id: string }>(items: T[], seed: string): T[] {
  const scored = items.map((item, i) => {
    let h = 0
    const key = seed + item.id + i
    for (let j = 0; j < key.length; j++) h = (h * 31 + key.charCodeAt(j)) >>> 0
    return { item, h }
  })
  scored.sort((a, b) => a.h - b.h)
  return scored.map((s) => s.item)
}

function pickDistractorIds<T extends string>(correct: T, all: T[], count: number, seed: string): T[] {
  const rest = all.filter((x) => x !== correct)
  const shuffled = shuffleStable(
    rest.map((id) => ({ id })),
    seed,
  ).map((x) => x.id as T)
  return shuffled.slice(0, count)
}

/** 根据识种结果动态生成阶段 A 线索题（答案绑定该树种性状，不是统一假题） */
export function buildStageAFromSpecies(species: SpeciesProfile): QuizQuestion[] {
  const seed = species.id

  const leafOpts: LeafType[] = ['broad', 'needle']
  const leafDistractors = pickDistractorIds(species.leafType, leafOpts, 1, seed + 'leaf')
  const leafOptions = shuffleStable(
    [
      { id: species.leafType, label: leafLabels[species.leafType] },
      ...leafDistractors.map((id) => ({ id, label: leafLabels[id] })),
      { id: 'unclear', label: leafLabels.unclear },
    ],
    seed + 'leafopt',
  )

  const formPool: TreeForm[] = ['cone', 'round', 'column', 'fan', 'oval', 'weeping']
  const formDistractors = pickDistractorIds(species.form, formPool, 2, seed + 'form')
  const formOptions = shuffleStable(
    [
      { id: species.form, label: formLabels[species.form] },
      ...formDistractors.map((id) => ({ id, label: formLabels[id] })),
    ],
    seed + 'formopt',
  )

  const barkPool: BarkType[] = ['smooth', 'furrowed', 'patchy', 'exfoliating', 'corky']
  const barkDistractors = pickDistractorIds(species.bark, barkPool, 2, seed + 'bark')
  const barkOptions = shuffleStable(
    [
      { id: species.bark, label: barkLabels[species.bark] },
      ...barkDistractors.map((id) => ({ id, label: barkLabels[id] })),
      { id: 'hidden', label: barkLabels.hidden },
    ],
    seed + 'barkopt',
  )

  const branchPool: Branching[] = ['opposite', 'alternate', 'whorled']
  const branchDistractors = pickDistractorIds(species.branching, branchPool, 1, seed + 'br')
  const branchOptions = shuffleStable(
    [
      { id: species.branching, label: branchLabels[species.branching] },
      ...branchDistractors.map((id) => ({ id, label: branchLabels[id] })),
      { id: 'unclear', label: branchLabels.unclear },
    ],
    seed + 'bropt',
  )

  return [
    {
      id: `q-leaf-${species.id}`,
      prompt: '从图中可见的叶子线索看，它更像哪一类？',
      options: leafOptions,
      answerId: species.leafType,
      explain: `先分清阔叶与针叶。${species.leafHint}——这是后续识种的第一步（此处暂不公布树名）。`,
      topicId: 'leaf',
      tags: ['leaf', species.leafType],
    },
    {
      id: `q-form-${species.id}`,
      prompt: '整株树的轮廓更接近？',
      options: formOptions,
      answerId: species.form,
      explain: `树形反映抢光与立地策略。${species.formHint}`,
      topicId: 'form',
      tags: ['form'],
    },
    {
      id: `q-bark-${species.id}`,
      prompt: '如果能看见树干，树皮最像？',
      options: barkOptions,
      answerId: species.bark,
      explain: `树皮纹理随年龄加深。${species.barkHint}`,
      topicId: 'bark',
      tags: ['bark'],
    },
    {
      id: `q-branch-${species.id}`,
      prompt: '从可见的分枝方式看，更接近？',
      options: branchOptions,
      answerId: species.branching,
      explain: `对生 / 互生 / 轮生是重要枝干线索。${species.branchingHint}`,
      topicId: 'form',
      tags: ['branch'],
    },
  ]
}

/** 阶段 B：个性阅读——读「这一棵」的独特性 */
export const stageBBank: SoftQuestion[] = [
  {
    id: 'b-site',
    prompt: '这棵树此刻站在怎样的立地？',
    kind: 'choice',
    options: [
      { id: 'street', label: '城市行道 / 广场 / 园区' },
      { id: 'forest', label: '林地 / 山坡 / 自然群落' },
      { id: 'water', label: '水边 / 湿地附近' },
      { id: 'yard', label: '庭院 / 校园等小尺度空间' },
      { id: 'unknown', label: '背景太少，难以判断' },
    ],
    reflection:
      '立地决定光、水、风与人为干扰。同一种树，种在行道与山坡上，会长成不同的样子。',
  },
  {
    id: 'b-city-forest',
    prompt: '它更像「城市里的树」，还是「林子里的树」？',
    kind: 'choice',
    options: [
      { id: 'city', label: '城市树：修剪、铺装、车流干扰明显' },
      { id: 'forest', label: '林中树：与邻居争光、树干更通直或更高耸' },
      { id: 'edge', label: '林缘 / 过渡带：两边特征都有一点' },
      { id: 'unsure', label: '说不准，需要再走近看' },
    ],
    reflection:
      '没有绝对对错。关键是你有没有看到：人工管理痕迹，还是自然竞争留下的姿态。',
  },
  {
    id: 'b-season',
    prompt: '照片里的季节与生长状态，给你什么感觉？',
    kind: 'choice',
    options: [
      { id: 'leafy', label: '叶片茂盛，像生长季' },
      { id: 'autumn', label: '叶色转黄/转红，有秋色' },
      { id: 'bare', label: '落叶后骨架清晰' },
      { id: 'evergreen', label: '常绿，季节感不强' },
    ],
    reflection:
      '季节改变可读的线索：休眠季看枝形，秋季看变色，生长季看叶型与树冠密度。',
  },
  {
    id: 'b-posture',
    prompt: '这棵树的「姿势」更像？',
    kind: 'choice',
    options: [
      { id: 'upright', label: '主干通直，树冠端正' },
      { id: 'lean', label: '明显倾斜或偏冠' },
      { id: 'flag', label: '一侧枝叶更盛，像被风塑过' },
      { id: 'wounded', label: '有伤疤、枯梢或修剪残桩' },
    ],
    reflection:
      '姿势记录了光、风、空间与伤害史。相邻两棵同种树，也可能一个偏冠、一个端正。',
  },
  {
    id: 'b-unique',
    prompt: '如果用一句话写下「这一棵」最特别的地方（可选）',
    kind: 'text',
    placeholder: '例如：东侧被楼挡住，树冠明显向西伸展…',
    reflection:
      '树木侦探的终点不是背下树名，而是学会提问：这一棵，和它的邻居有何不同？',
  },
]

export function pickStageBQuestions(): SoftQuestion[] {
  return [...stageBBank]
}

function zhOptionFromCandidate(c: RecognitionCandidate): QuizOption | null {
  const label = c.matched?.nameZh ?? shortZhOptionLabel(c.nameZh)
  if (!isZhCommonLabel(label)) return null
  // Skip placeholder labels for unmatched English/Latin hits
  if (label.startsWith('未入库候选')) return null
  return {
    id: c.matched?.id ?? `sci:${c.scientificName}`,
    label,
  }
}

/** 终局「你所观察的树是…」：选项仅简体常用名；识种结果只是参考，可能有误 */
export function buildSpeciesIdentityFromRecognition(recognition: RecognitionResult): {
  options: QuizOption[]
  answerId: string
  answerLabel: string
  answerTree: CartoonTree
  explain: string
  profile: SpeciesProfile | null
  reveal: SpeciesRevealFacts | null
  lowConfidence: boolean
} | null {
  const best = recognition.best
  if (!best) return null

  const profile = best.matched
  // Without a Chinese common name we cannot build fair quiz options
  const answerLabel = profile?.nameZh ?? (isZhCommonLabel(best.nameZh) ? best.nameZh : null)
  if (!answerLabel) return null

  const answerId = profile?.id ?? `sci:${best.scientificName}`

  const fromCandidates = recognition.candidates
    .map(zhOptionFromCandidate)
    .filter((o): o is QuizOption => !!o)

  // pad with library distractors of same leaf type when too few
  const leaf = profile?.leafType ?? recognition.hint.leafGuess
  const pads = speciesLibrary
    .filter((s) => (leaf === 'unknown' ? true : s.leafType === leaf) && s.id !== profile?.id)
    .slice(0, 6)
    .map((s) => ({ id: s.id, label: s.nameZh }))

  const merged: QuizOption[] = []
  for (const opt of [...fromCandidates, ...pads]) {
    if (!isZhCommonLabel(opt.label)) continue
    if (!merged.some((m) => m.id === opt.id || m.label === opt.label)) merged.push(opt)
  }

  // Ensure the answer itself is present
  if (!merged.some((m) => m.id === answerId)) {
    merged.unshift({ id: answerId, label: answerLabel })
  }

  const options = merged.slice(0, 5).sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))

  // Final safety: every option label must be Simplified Chinese only
  if (options.some((o) => !isZhCommonLabel(o.label))) return null

  const answerTree: CartoonTree = profile
    ? speciesAsCartoon(profile)
    : {
        id: answerId,
        name: answerLabel,
        tip: '识种引擎给出的参考候选，仍需用叶片与树皮线索自行核对。',
        leafType: recognition.hint.leafGuess === 'needle' ? 'needle' : 'broad',
        canopy: '#4f8a62',
        trunk: '#6b5344',
        accent: '#6fad7e',
        shape: 'round',
      }

  const scorePct = Math.round(best.score * 100)
  const lowConfidence = recognition.lowConfidence ?? best.score < 0.55
  const confidenceNote = lowConfidence
    ? `置信约 ${scorePct}%（偏低，仅作参考，候选可能有误）`
    : `置信约 ${scorePct}%（仍可能有误，请对照叶片与树皮）`

  const explain = profile
    ? `识种引擎参考结果偏「${answerLabel}」（拉丁名 ${best.scientificName}，${confidenceNote}）。${profile.tip}不要把排名第一当成定论——用你的观察去验证或推翻它。`
    : `识种引擎参考结果偏「${answerLabel}」（拉丁名 ${best.scientificName}，${confidenceNote}）。本种暂未收入本地性状库；请继续用叶型、树皮等线索自行核对。`

  const reveal: SpeciesRevealFacts | null = profile
    ? speciesRevealFacts(profile)
    : {
        nameZh: answerLabel,
        aliasesZh: [],
        nameTraditional: '—',
        nameEn: '—',
        scientificName: best.scientificName,
        taxon: '种属待核对',
        habit: '资料不足，请结合实地观察判断立地与习性。',
        features: '请优先核对叶片形态、着生方式与树皮纹理。',
      }

  return {
    options,
    answerId,
    answerLabel,
    answerTree,
    explain,
    profile,
    reveal,
    lowConfidence,
  }
}

/** @deprecated */
export function pickStageAQuestions(hint: VisionHint): QuizQuestion[] {
  const fallback =
    hint.leafGuess === 'needle'
      ? speciesLibrary.find((s) => s.id === 'pine')!
      : speciesLibrary.find((s) => s.id === 'camphor')!
  return buildStageAFromSpecies(fallback)
}

/** @deprecated */
export function buildSpeciesIdentity(hint: VisionHint) {
  const fallback =
    hint.leafGuess === 'needle'
      ? speciesLibrary.find((s) => s.id === 'pine')!
      : speciesLibrary.find((s) => s.id === 'ginkgo')!
  return {
    options: speciesLibrary.slice(0, 5).map((s) => ({ id: s.id, label: s.nameZh })),
    answerId: fallback.id,
    answerTree: speciesAsCartoon(fallback),
    explain: fallback.tip,
  }
}

/** @deprecated */
export function pickQuestions(hint: VisionHint): QuizQuestion[] {
  return pickStageAQuestions(hint)
}

/** @deprecated */
export const quizBank: QuizQuestion[] = []
export const stageABank: QuizQuestion[] = []
