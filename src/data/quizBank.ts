import { cartoonTrees, type CartoonTree } from './trees'

export type QuizOption = {
  id: string
  label: string
}

export type QuizQuestion = {
  id: string
  prompt: string
  options: QuizOption[]
  /** correct option id */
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
  /** soft reflection after the user responds */
  reflection: string
  placeholder?: string
}

export type VisionHint = {
  leafGuess: 'broad' | 'needle' | 'unknown'
  greenRatio: number
  brownRatio: number
  mode: 'heuristic' | 'teaching'
}

/** 阶段 A：侦探识种——有标准参考答案（叶型/树形/树皮等线索） */
export const stageABank: QuizQuestion[] = [
  {
    id: 'q-leaf-type',
    prompt: '从图中可见的叶子线索看，它更像哪一类？',
    options: [
      { id: 'broad', label: '阔叶（叶片较宽扁）' },
      { id: 'needle', label: '针叶（细长如针或鳞片）' },
      { id: 'unclear', label: '看不清叶子，先跳过' },
    ],
    answerId: 'broad',
    explain: '阔叶与针叶是读树的第一把钥匙。先分清叶型，再往下追树形与树皮。',
    topicId: 'leaf',
    tags: ['leaf', 'broad'],
  },
  {
    id: 'q-leaf-needle',
    prompt: '这些叶子看起来更像？',
    options: [
      { id: 'needle', label: '针叶或鳞叶（松杉柏一类）' },
      { id: 'broad', label: '宽大的阔叶' },
      { id: 'mixed', label: '两种都有，像混交林' },
    ],
    answerId: 'needle',
    explain: '针叶缩小表面积，利于保水；常与塔形、柱形轮廓一起出现。',
    topicId: 'leaf',
    tags: ['leaf', 'needle'],
  },
  {
    id: 'q-form',
    prompt: '整株树的轮廓更接近？',
    options: [
      { id: 'cone', label: '塔形 / 圆锥形' },
      { id: 'round', label: '伞形 / 圆球形' },
      { id: 'irregular', label: '不规则、偏冠或修剪过' },
    ],
    answerId: 'round',
    explain: '树形是抢光策略的外现：开阔处阔叶常更圆展，林内或针叶树更易呈尖塔形。',
    topicId: 'form',
    tags: ['form'],
  },
  {
    id: 'q-bark',
    prompt: '如果能看见树干，树皮最像？',
    options: [
      { id: 'smooth', label: '较光滑或浅裂' },
      { id: 'furrowed', label: '深纵裂、粗糙' },
      { id: 'patchy', label: '斑驳、片状脱落' },
      { id: 'hidden', label: '被叶子挡住，看不清' },
    ],
    answerId: 'furrowed',
    explain: '树皮纹理随年龄加深。光滑、深裂、斑驳脱落，各自指向不同的年龄与种类线索。',
    topicId: 'bark',
    tags: ['bark'],
  },
  {
    id: 'q-branch',
    prompt: '从可见的分枝方式看，更接近？',
    options: [
      { id: 'opposite', label: '对生（左右成对）' },
      { id: 'alternate', label: '互生（左右交错）' },
      { id: 'unclear', label: '角度或距离看不清' },
    ],
    answerId: 'alternate',
    explain: '对生与互生是识种的重要枝干线索；看不清时，先记下「暂时未知」，别硬猜。',
    topicId: 'form',
    tags: ['branch'],
  },
]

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

/** 根据启发式线索挑选阶段 A 题（不含树种终局题） */
export function pickStageAQuestions(hint: VisionHint): QuizQuestion[] {
  const leafQ =
    hint.leafGuess === 'needle'
      ? stageABank.find((q) => q.id === 'q-leaf-needle')!
      : stageABank.find((q) => q.id === 'q-leaf-type')!

  const leafAdjusted: QuizQuestion = {
    ...leafQ,
    answerId:
      hint.leafGuess === 'needle'
        ? 'needle'
        : hint.leafGuess === 'broad'
          ? 'broad'
          : leafQ.answerId,
    explain:
      hint.mode === 'heuristic'
        ? `${leafQ.explain}（本次依据图片颜色/纹理启发式偏向「${
            hint.leafGuess === 'needle' ? '针叶' : hint.leafGuess === 'broad' ? '阔叶' : '不明'
          }」，仅供练习。）`
        : leafQ.explain,
  }

  const formQ = stageABank.find((q) => q.id === 'q-form')!
  const formAdjusted: QuizQuestion = {
    ...formQ,
    answerId:
      hint.leafGuess === 'needle' ? 'cone' : hint.leafGuess === 'broad' ? 'round' : formQ.answerId,
  }

  const barkQ = stageABank.find((q) => q.id === 'q-bark')!
  const branchQ = stageABank.find((q) => q.id === 'q-branch')!

  return [leafAdjusted, formAdjusted, barkQ, branchQ]
}

export function pickStageBQuestions(): SoftQuestion[] {
  return [...stageBBank]
}

/** 根据叶型线索给出「你所观察的树是…」候选项与参考答案 */
export function buildSpeciesIdentity(hint: VisionHint): {
  options: QuizOption[]
  answerId: string
  answerTree: CartoonTree
  explain: string
} {
  const pool =
    hint.leafGuess === 'needle'
      ? cartoonTrees.filter((t) => t.leafType === 'needle')
      : hint.leafGuess === 'broad'
        ? cartoonTrees.filter((t) => t.leafType === 'broad')
        : cartoonTrees

  // 教学启发式：在匹配叶型的树中选一棵作参考答案，并混入干扰项
  const answerTree =
    hint.leafGuess === 'needle'
      ? cartoonTrees.find((t) => t.id === 'pine')!
      : hint.leafGuess === 'broad'
        ? cartoonTrees.find((t) => t.id === 'ginkgo')!
        : cartoonTrees.find((t) => t.id === 'camphor')!

  const distractors = pool.filter((t) => t.id !== answerTree.id).slice(0, 3)
  const otherType =
    answerTree.leafType === 'needle'
      ? cartoonTrees.find((t) => t.leafType === 'broad')!
      : cartoonTrees.find((t) => t.leafType === 'needle')!

  const mixed = [answerTree, ...distractors, otherType]
  // 稳定打乱：按 id 排序再交错，避免每轮随机导致测试困难
  const options = mixed
    .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
    .slice(0, 5)
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    .map((t) => ({ id: t.id, label: t.name }))

  const leafLabel =
    hint.leafGuess === 'needle' ? '针叶' : hint.leafGuess === 'broad' ? '阔叶' : '未明叶型'

  return {
    options,
    answerId: answerTree.id,
    answerTree,
    explain: `综合叶型（偏${leafLabel}）与常见城市/林地树种线索，本次教学参考答案是「${answerTree.name}」。${answerTree.tip}真实野外仍需对照更多特征；相邻同种也会长得不一样。`,
  }
}

/** @deprecated kept for any residual imports — prefer pickStageAQuestions */
export function pickQuestions(hint: VisionHint): QuizQuestion[] {
  return pickStageAQuestions(hint)
}

/** @deprecated */
export const quizBank = stageABank
