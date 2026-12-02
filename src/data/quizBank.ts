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
  explain: string
  topicId: string
  /** used to filter by heuristic */
  tags?: string[]
}

/** 教学题库：按观察线索逐步引导 */
export const quizBank: QuizQuestion[] = [
  {
    id: 'q-leaf-type',
    prompt: '从图中可见的叶子线索看，它更像哪一类？',
    options: [
      { id: 'broad', label: '阔叶（叶片较宽扁）' },
      { id: 'needle', label: '针叶（细长如针或鳞片）' },
      { id: 'unclear', label: '看不清叶子，先跳过' },
    ],
    answerId: 'broad',
    explain: '阔叶与针叶是读树的第一步。答对与否都请再看一眼叶缘与厚度——这比背树名更重要。',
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
    explain: '针叶树常呈塔形或柱形，叶子缩小以减少水分散失，适应较干或寒冷环境。',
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
    explain: '树形是「抢光策略」的外现：孤植阔叶常更圆展，林内或针叶树更易呈尖塔形。',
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
    explain: '树皮随年龄加深纹理。斑驳脱落常见于梧桐；深裂多见于松与许多老阔叶树。',
    topicId: 'bark',
    tags: ['bark'],
  },
  {
    id: 'q-site',
    prompt: '这棵树更可能站在怎样的立地？',
    options: [
      { id: 'street', label: '城市行道 / 广场' },
      { id: 'forest', label: '林地 / 山坡' },
      { id: 'water', label: '水边 / 湿地附近' },
      { id: 'unknown', label: '背景太少，难以判断' },
    ],
    answerId: 'forest',
    explain: '立地决定光、水、风与人为干扰。读树要连同「它站在哪」一起读。',
    topicId: 'site',
    tags: ['site'],
  },
  {
    id: 'q-light',
    prompt: '树冠生长看起来？',
    options: [
      { id: 'even', label: '两侧大致均匀' },
      { id: 'oneside', label: '明显偏一侧更茂盛' },
      { id: 'sparse', label: '整体偏稀疏或顶部枯损' },
    ],
    answerId: 'even',
    explain: '偏冠常提示单向光或风；稀疏与枯梢可能关联水分、病害或竞争。',
    topicId: 'light',
    tags: ['light'],
  },
  {
    id: 'q-season',
    prompt: '照片里的季节线索更像？',
    options: [
      { id: 'leafy', label: '叶片茂盛（生长季）' },
      { id: 'autumn', label: '叶色变黄/变红（秋色）' },
      { id: 'bare', label: '落叶后骨架清晰（休眠季）' },
      { id: 'evergreen', label: '常绿，季节感不强' },
    ],
    answerId: 'leafy',
    explain: '季节改变可读的线索：落叶树冬季看枝形，秋季看变色；常绿树则更依赖叶型与树皮。',
    topicId: 'season',
    tags: ['season'],
  },
  {
    id: 'q-context',
    prompt: '它与周边环境的关系更像？',
    options: [
      { id: 'alone', label: '相对孤立，树冠开阔' },
      { id: 'group', label: '与其他树紧密相邻' },
      { id: 'managed', label: '明显人工种植或修剪' },
    ],
    answerId: 'group',
    explain: '孤木与林分中的树「长得不一样」。每棵树都是它自己的位置、邻居与历史的结果。',
    topicId: 'context',
    tags: ['context'],
  },
  {
    id: 'q-unique',
    prompt: '读完这些线索，你觉得最重要的是？',
    options: [
      { id: 'name', label: '立刻知道准确树名' },
      { id: 'observe', label: '先观察它如何与众不同' },
      { id: 'memorize', label: '背下所有特征表' },
    ],
    answerId: 'observe',
    explain: '树木侦探的目标不是死记硬背，而是学会提问：这棵树的叶、形、皮、地、光，告诉了你什么？',
    topicId: 'context',
    tags: ['meta'],
  },
]

export type VisionHint = {
  leafGuess: 'broad' | 'needle' | 'unknown'
  greenRatio: number
  brownRatio: number
  mode: 'heuristic' | 'teaching'
}

/** 根据启发式线索挑选 5 道题 */
export function pickQuestions(hint: VisionHint): QuizQuestion[] {
  const leafQ =
    hint.leafGuess === 'needle'
      ? quizBank.find((q) => q.id === 'q-leaf-needle')!
      : quizBank.find((q) => q.id === 'q-leaf-type')!

  // 动态修正叶型题正确答案以匹配启发式（教学模式仍诚实标注）
  const leafAdjusted: QuizQuestion = {
    ...leafQ,
    answerId:
      hint.leafGuess === 'needle'
        ? 'needle'
        : hint.leafGuess === 'broad'
          ? leafQ.id === 'q-leaf-type'
            ? 'broad'
            : 'broad'
          : leafQ.answerId,
    explain:
      hint.mode === 'heuristic'
        ? `${leafQ.explain}（本次依据图片颜色/纹理启发式猜测叶型为「${
            hint.leafGuess === 'needle' ? '偏针叶' : hint.leafGuess === 'broad' ? '偏阔叶' : '不明'
          }」，仅供练习。）`
        : leafQ.explain,
  }

  const rest = [
    quizBank.find((q) => q.id === 'q-form')!,
    quizBank.find((q) => q.id === 'q-bark')!,
    quizBank.find((q) => q.id === 'q-site')!,
    quizBank.find((q) => q.id === 'q-light')!,
    quizBank.find((q) => q.id === 'q-season')!,
    quizBank.find((q) => q.id === 'q-context')!,
    quizBank.find((q) => q.id === 'q-unique')!,
  ]

  // 选 4 道 + 叶型题，共 5 道
  const chosen = [leafAdjusted, ...rest.slice(0, 4)]
  return chosen
}
