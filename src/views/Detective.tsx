'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import {
  buildSpeciesIdentityFromRecognition,
  buildStageAFromSpecies,
  pickStageBQuestions,
  type QuizQuestion,
  type RecognitionResult,
  type SoftQuestion,
  type SpeciesRevealFacts,
} from '../data/quizBank'
import type { CartoonTree } from '../data/trees'
import { speciesLibrary, speciesAsCartoon } from '../data/species'
import { TreeCartoon } from '../components/TreeCartoon'
import { fetchSpeciesEnrichment } from '../lib/enrichClient'
import { paletteFromImageUrl, tinyThumbFromImageUrl } from '../lib/photoPalette'
import { analyzeTreeImage } from '../lib/vision'
import {
  formatCaseStamp,
  loadProgress,
  plantCaseTree,
  settleCase,
  startSession,
  type Progress,
} from '../lib/storage'

type Phase = 'upload' | 'blocked' | 'stageA' | 'identify' | 'stageB' | 'done'

type SpeciesId = NonNullable<ReturnType<typeof buildSpeciesIdentityFromRecognition>>

export function Detective() {
  const [phase, setPhase] = useState<Phase>('upload')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [recognition, setRecognition] = useState<RecognitionResult | null>(null)
  const [blockMessage, setBlockMessage] = useState<string | null>(null)
  const [stageA, setStageA] = useState<QuizQuestion[]>([])
  const [stageB, setStageB] = useState<SoftQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [acked, setAcked] = useState(false)
  const [stageAAnswers, setStageAAnswers] = useState<Record<string, string>>({})
  const [species, setSpecies] = useState<SpeciesId | null>(null)
  const [speciesPick, setSpeciesPick] = useState<string | null>(null)
  const [speciesRevealed, setSpeciesRevealed] = useState(false)
  const [softPick, setSoftPick] = useState<string | null>(null)
  const [softText, setSoftText] = useState('')
  const [softAcked, setSoftAcked] = useState(false)
  const [progress, setProgress] = useState<Progress>(() => loadProgress())
  const [reward, setReward] = useState<CartoonTree | null>(null)
  const [rewardStamp, setRewardStamp] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [enriching, setEnriching] = useState(false)
  const [enrichSource, setEnrichSource] = useState<string | null>(null)
  const [earnedPlant, setEarnedPlant] = useState(false)

  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const enrichGen = useRef(0)

  const currentA = stageA[index]
  const currentB = stageB[index]

  const onFile = async (file: File | undefined) => {
    if (!file) {
      setBlockMessage('未选择文件，请拍照或从相册选择图片。')
      setPhase('blocked')
      return
    }
    if (!file.type.startsWith('image/')) {
      setBlockMessage('仅支持图片文件（JPG / PNG / WEBP 等），请重新选择。')
      setPhase('blocked')
      return
    }
    if (file.size < 32) {
      setBlockMessage('图片过小或已损坏，请换一张清晰的树木照片。')
      setPhase('blocked')
      return
    }
    setBusy(true)
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      const { previewUrl: url, hint: h, recognition: rec } = await analyzeTreeImage(file)
      setPreviewUrl(url)
      setRecognition(rec)
      setReward(null)
      startSession()
      setProgress(loadProgress())

      if (rec.provider === 'unavailable' || !rec.best) {
        setBlockMessage(rec.message || '识种未成功，请重试。')
        setPhase('blocked')
        return
      }

      const identity = buildSpeciesIdentityFromRecognition(rec)
      if (!identity) {
        setBlockMessage('识种结果无法生成题目，请换一张更清晰的照片。')
        setPhase('blocked')
        return
      }

      const profile =
        identity.profile ??
        speciesLibrary.find((s) => s.id === identity.answerId) ??
        null

      // 题目答案绑定识种树种性状；若库中无匹配，用候选叶型生成近似题
      const questions = profile
        ? buildStageAFromSpecies(profile)
        : buildStageAFromSpecies(
            speciesLibrary.find((s) => s.leafType === (h.leafGuess === 'needle' ? 'needle' : 'broad')) ??
              speciesLibrary[0],
          )

      setSpecies(identity)
      setStageA(questions)
      setStageB(pickStageBQuestions())
      setIndex(0)
      setSelected(null)
      setAcked(false)
      setStageAAnswers({})
      setSpeciesPick(null)
      setSpeciesRevealed(false)
      setSoftPick(null)
      setSoftText('')
      setSoftAcked(false)
      setBlockMessage(null)
      setEnrichSource(null)
      setEarnedPlant(false)
      setRewardStamp(null)
      setPhase('stageA')

      // Unknown-to-local-library species: enrich from Wikipedia / Wikidata in background
      if (!identity.profile && rec.best?.scientificName) {
        const gen = ++enrichGen.current
        setEnriching(true)
        void fetchSpeciesEnrichment({
          scientificName: rec.best.scientificName,
          nameZh: identity.answerLabel,
          commonNames: rec.best.commonNames,
        }).then((facts) => {
          if (gen !== enrichGen.current) return
          const reveal: SpeciesRevealFacts = {
            nameZh: facts.nameZh,
            aliasesZh: facts.aliasesZh,
            nameTraditional: facts.nameTraditional,
            nameEn: facts.nameEn,
            scientificName: facts.scientificName || rec.best!.scientificName,
            taxon: facts.taxon,
            habit: facts.habit,
            features: facts.features,
          }
          setSpecies((prev) => (prev ? { ...prev, reveal } : prev))
          setEnrichSource(facts.source)
          setEnriching(false)
        })
      } else {
        setEnriching(false)
      }
    } finally {
      setBusy(false)
      if (cameraRef.current) cameraRef.current.value = ''
      if (galleryRef.current) galleryRef.current.value = ''
    }
  }

  const chooseStageA = (optionId: string) => {
    if (!currentA || acked) return
    setSelected(optionId)
    setAcked(true)
    setStageAAnswers((prev) => ({ ...prev, [currentA.id]: optionId }))
  }

  const nextStageA = () => {
    if (index + 1 >= stageA.length) {
      setIndex(0)
      setSelected(null)
      setAcked(false)
      setPhase('identify')
      return
    }
    setIndex((i) => i + 1)
    setSelected(null)
    setAcked(false)
  }

  const chooseSpecies = (optionId: string) => {
    if (!species || speciesRevealed) return
    setSpeciesPick(optionId)
    setSpeciesRevealed(true)

    const stageACorrectCount = stageA.filter((q) => stageAAnswers[q.id] === q.answerId).length
    const speciesCorrect = optionId === species.answerId
    const { progress: next, earnedPlant: earned } = settleCase({
      stageACorrectCount,
      stageATotal: stageA.length,
      speciesCorrect,
    })
    setProgress(next)
    setEarnedPlant(earned)
    setReward(null)
  }

  const enterStageB = () => {
    setIndex(0)
    setSoftPick(null)
    setSoftText('')
    setSoftAcked(false)
    setPhase('stageB')
  }

  const ackSoftChoice = (optionId: string) => {
    if (softAcked) return
    setSoftPick(optionId)
    setSoftAcked(true)
  }

  const ackSoftText = () => {
    if (softAcked) return
    setSoftAcked(true)
  }

  const finishCaseAndPlant = async () => {
    if (!species) {
      setPhase('done')
      return
    }
    const baseTree = species.profile
      ? speciesAsCartoon(species.profile)
      : species.answerTree

    let tree = { ...baseTree }
    let thumb: string | null = null
    if (previewUrl) {
      const [palette, tiny] = await Promise.all([
        paletteFromImageUrl(previewUrl),
        tinyThumbFromImageUrl(previewUrl),
      ])
      if (palette) tree = { ...tree, ...palette }
      thumb = tiny
    }

    const { progress: next, cartoon } = plantCaseTree({
      tree,
      scientificName: recognition?.best?.scientificName || species.reveal?.scientificName,
      photoThumb: thumb,
      force: true,
    })
    setProgress(next)
    setReward(cartoon)
    setRewardStamp(formatCaseStamp())
    setPhase('done')
  }

  const nextStageB = () => {
    if (index + 1 >= stageB.length) {
      void finishCaseAndPlant()
      return
    }
    setIndex((i) => i + 1)
    setSoftPick(null)
    setSoftText('')
    setSoftAcked(false)
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    enrichGen.current += 1
    setPreviewUrl(null)
    setRecognition(null)
    setBlockMessage(null)
    setStageA([])
    setStageB([])
    setSpecies(null)
    setIndex(0)
    setSelected(null)
    setAcked(false)
    setStageAAnswers({})
    setSpeciesPick(null)
    setSpeciesRevealed(false)
    setSoftPick(null)
    setSoftText('')
    setSoftAcked(false)
    setReward(null)
    setRewardStamp(null)
    setEnriching(false)
    setEnrichSource(null)
    setEarnedPlant(false)
    setPhase('upload')
  }

  if (phase === 'upload') {
    return (
      <div className="page">
        <h1 className="page-title">探案现场</h1>
        <p className="page-sub">
          拍一张树木照片开始探案。识种引擎只提供参考候选，可能认错——真正的判断靠你的观察。
        </p>
        <div className="mode-badge">叶片近景优先 · 参考识种 · 两阶段观察</div>

        <div className="capture-tip" role="note">
          <p className="capture-tip-title">拍照建议</p>
          <p className="capture-tip-text">
            优先拍<strong>叶片近景</strong>：一张正面、完整、对焦清晰的叶子（或一小枝），比远景全株更容易认准。树皮特写可作补充；纯远景、逆光、严重遮挡时置信往往偏低。
          </p>
        </div>

        <div className="stage-map" aria-label="探案两阶段">
          <div className="stage-map-item">
            <span className="stage-map-tag">A</span>
            <div>
              <strong>侦探识种</strong>
              <p>按参考候选出叶型/树形/树皮题 → 最后猜树种</p>
            </div>
          </div>
          <div className="stage-map-item">
            <span className="stage-map-tag soft">B</span>
            <div>
              <strong>个性阅读</strong>
              <p>立地、季节、姿势——读「这一棵」的不同</p>
            </div>
          </div>
        </div>

        <div className="capture-grid">
          <label className={`capture-tile${busy ? ' busy' : ''}`}>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              disabled={busy}
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
            <span className="capture-icon" aria-hidden>
              ◎
            </span>
            <p className="upload-title">{busy ? '正在识种…' : '拍照识别'}</p>
            <p className="upload-hint">优先拍叶片近景</p>
          </label>
          <label className={`capture-tile${busy ? ' busy' : ''}`}>
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
            <span className="capture-icon" aria-hidden>
              ▤
            </span>
            <p className="upload-title">{busy ? '正在识种…' : '相册上传'}</p>
            <p className="upload-hint">选清晰的叶片或树皮图</p>
          </label>
        </div>
        <p className="capture-footnote">
          识种由服务端调用 Pl@ntNet（Powered by Pl@ntNet）。排名第一不是定论；图片仅用于本次识别请求。
        </p>
      </div>
    )
  }

  if (phase === 'blocked') {
    const needsSecret = !!(blockMessage && /密钥|PLANTNET|配置/.test(blockMessage))
    const showPreview =
      !!previewUrl &&
      !(blockMessage && /无法解码|损坏|过小|仅支持图片/.test(blockMessage))
    return (
      <div className="page">
        <h1 className="page-title">{needsSecret ? '识种未就绪' : '无法开始探案'}</h1>
        {showPreview && (
          <div className="preview-wrap">
            <img src={previewUrl} alt="你上传的树木照片" />
          </div>
        )}
        <div className="explain-panel">
          <p className="explain-label">{needsSecret ? '需要真实识种服务' : '请换一张照片重试'}</p>
          <p className="explain-text">{blockMessage}</p>
          {needsSecret && (
            <p className="explain-text muted-note">
              真实识种依赖 Pl@ntNet。请在 Cursor Apps 的安全表单中配置密钥；配好并重新发布后即走真实数据。
            </p>
          )}
          <button type="button" className="btn btn-moss btn-block" onClick={reset}>
            返回重试
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'done') {
    return (
      <div className="page">
        <div className="done-panel">
          <h2>本案告一段落</h2>
          <p>
            你完成了识种与个性阅读两程。记住：即使两棵相邻的同种树，立地与姿势也可能截然不同——读树，是读「这一棵」。
          </p>
          {reward && (
            <div className="reward-toast case-planted">
              <TreeCartoon tree={reward} size={64} />
              <p>
                已在本月林地种下 <strong>{reward.name}</strong>
                {rewardStamp ? (
                  <>
                    <br />
                    <span className="case-stamp">探案印记 · {rewardStamp}</span>
                  </>
                ) : null}
                {!earnedPlant && (
                  <>
                    <br />
                    <span className="muted-note">线索命中不多也无妨——完成阅读就会发芽。</span>
                  </>
                )}
              </p>
            </div>
          )}
          <div className="cta-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn-moss" onClick={reset}>
              再探一棵
            </button>
            <Link className="btn btn-primary" href="/woodland">
              查看林地
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="streak-bar">
        <span>
          {phase === 'stageA' && '阶段 A · 侦探识种'}
          {phase === 'identify' && '阶段 A · 树种推断'}
          {phase === 'stageB' && '阶段 B · 个性阅读'}
          {progress.streak > 0 && (
            <>
              {' · '}连击 <strong>{progress.streak}</strong>
            </>
          )}
        </span>
        <span>
          {phase === 'stageA' && `${index + 1} / ${stageA.length}`}
          {phase === 'identify' && '终局'}
          {phase === 'stageB' && `${index + 1} / ${stageB.length}`}
        </span>
      </div>

      {previewUrl && (
        <div className="preview-wrap">
          <img src={previewUrl} alt="你上传的树木照片" />
        </div>
      )}

      <div className={`stage-banner${phase === 'stageB' ? ' soft' : ''}`}>
        {phase === 'stageB'
          ? '无标准答案 · 记录你对这一棵的判断'
          : recognition?.lowConfidence
            ? '识种置信偏低 · 题目仅按参考候选生成 · 请用观察验证或推翻'
            : recognition?.provider === 'plantnet'
              ? '题目按参考识种候选生成 · 候选可能有误 · 答完再揭晓'
              : '有参考答案 · 答完所有线索后再揭晓树种与林地奖励'}
      </div>

      {phase === 'stageA' && (
        <>
          <div className="quiz-progress" aria-hidden>
            {stageA.map((q, i) => (
              <div
                key={q.id}
                className={`quiz-dot${i < index ? ' done' : ''}${i === index ? ' current' : ''}`}
              >
                <span />
              </div>
            ))}
          </div>

          {currentA && (
            <>
              <h2 className="quiz-prompt">{currentA.prompt}</h2>
              <div className="option-list" role="listbox" aria-label="选项">
                {currentA.options.map((opt) => {
                  let cls = 'option'
                  if (acked && opt.id === selected) cls += ' picked'
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={cls}
                      disabled={acked}
                      onClick={() => chooseStageA(opt.id)}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              {acked && (
                <div className="explain-panel">
                  <p className="explain-label">观察笔记（暂不揭晓树种）</p>
                  <p className="explain-text">{currentA.explain}</p>
                  <button type="button" className="btn btn-moss btn-block" onClick={nextStageA}>
                    {index + 1 >= stageA.length ? '进入树种推断' : '下一题'}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {phase === 'identify' && species && (
        <>
          <h2 className="quiz-prompt">你所观察的树是…</h2>
          <p className="identify-lead">
            选项均为简体常用名。它们来自参考识种候选与同叶型常见种——候选可能认错，请结合你刚做过的叶型/树皮观察来选。
          </p>
          <div className="option-list" role="listbox" aria-label="树种选项">
            {species.options.map((opt) => {
              let cls = 'option'
              let mark = ''
              if (speciesRevealed) {
                if (opt.id === species.answerId) {
                  cls += ' correct'
                  mark = ' · 参考结果'
                } else if (opt.id === speciesPick) {
                  cls += ' wrong'
                  mark = ' · 你的选择'
                }
              } else if (opt.id === speciesPick) {
                cls += ' picked'
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={cls}
                  disabled={speciesRevealed}
                  onClick={() => chooseSpecies(opt.id)}
                >
                  {opt.label}
                  {mark}
                </button>
              )
            })}
          </div>

          {speciesRevealed && (
            <div className="explain-panel">
              <p className="explain-label">
                {speciesPick === species.answerId
                  ? '你的推断与参考结果一致'
                  : '对照参考结果，再核对手中的线索'}
              </p>

              <div className="reveal-species" aria-live="polite">
                <p className="reveal-species-kicker">
                  参考识种结果（不论对错都会揭晓 · 可能有误）
                </p>
                <p className="reveal-species-name">{species.answerLabel}</p>
                {recognition?.best && (
                  <p className="reveal-species-meta">
                    拉丁名 {recognition.best.scientificName}
                    {typeof recognition.best.score === 'number' && (
                      <>
                        {' '}
                        · 置信约 {Math.round(recognition.best.score * 100)}%
                        {species.lowConfidence || recognition.lowConfidence ? '（偏低）' : ''}
                      </>
                    )}
                    {recognition.provider === 'plantnet' ? ' · Pl@ntNet' : ''}
                  </p>
                )}
                <p className="reveal-species-pick">
                  你的选择：
                  <strong>
                    {species.options.find((o) => o.id === speciesPick)?.label ?? '未选择'}
                  </strong>
                  {speciesPick === species.answerId ? '（与参考一致）' : '（与参考不同——值得再观察）'}
                </p>
                <p className="reveal-species-caveat">
                  引擎排名第一不是定论。若叶片形态对不上，相信你的眼睛，或换一张叶片近景重试。
                </p>
              </div>

              {enriching && (
                <p className="explain-text muted-note enrich-status">正在从百科补全种名与习性资料…</p>
              )}
              {!enriching && enrichSource && enrichSource !== 'local' && !species.profile && (
                <p className="explain-text muted-note enrich-status">
                  资料来源：{enrichSource === 'fallback' ? '本地回退（百科暂不可用）' : '维基百科 / Wikidata'}
                </p>
              )}

              {species.reveal && (
                <dl className="species-facts">
                  <div className="species-facts-row">
                    <dt>别名</dt>
                    <dd>
                      {species.reveal.aliasesZh.length
                        ? species.reveal.aliasesZh.join('、')
                        : '—'}
                    </dd>
                  </div>
                  <div className="species-facts-row">
                    <dt>繁体名</dt>
                    <dd>{species.reveal.nameTraditional}</dd>
                  </div>
                  <div className="species-facts-row">
                    <dt>英文名</dt>
                    <dd>{species.reveal.nameEn}</dd>
                  </div>
                  <div className="species-facts-row">
                    <dt>拉丁名</dt>
                    <dd lang="la">{species.reveal.scientificName}</dd>
                  </div>
                  <div className="species-facts-row">
                    <dt>种属</dt>
                    <dd>{species.reveal.taxon}</dd>
                  </div>
                  <div className="species-facts-row">
                    <dt>简单习性</dt>
                    <dd>{species.reveal.habit}</dd>
                  </div>
                  <div className="species-facts-row">
                    <dt>简单特征</dt>
                    <dd>{species.reveal.features}</dd>
                  </div>
                </dl>
              )}

              <p className="explain-text">{species.explain}</p>

              <div className="answer-review">
                <p className="explain-label">阶段 A · 线索题对照</p>
                <p className="answer-review-lead">每题对照你的选择与参考答案（终局后才揭晓）。</p>
                <ul className="answer-review-list">
                  {stageA.map((q) => {
                    const userId = stageAAnswers[q.id]
                    const userLabel =
                      q.options.find((o) => o.id === userId)?.label ?? (userId ? userId : '未作答')
                    const correctLabel =
                      q.options.find((o) => o.id === q.answerId)?.label ?? q.answerId
                    const hit = userId === q.answerId
                    return (
                      <li key={q.id} className={`answer-review-item${hit ? ' hit' : ' miss'}`}>
                        <p className="answer-review-prompt">{q.prompt}</p>
                        <p className="answer-review-row">
                          <span className="answer-review-tag">你的选择</span>
                          {userLabel}
                        </p>
                        <p className="answer-review-row">
                          <span className="answer-review-tag ok">参考答案</span>
                          {correctLabel}
                        </p>
                        <p className="answer-review-explain">{q.explain}</p>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <p className="explain-text muted-note">
                完成阶段 B 个性阅读后，会把「这一棵」种进本月林地，并盖上探案日期时间印记。
              </p>
              <button type="button" className="btn btn-moss btn-block" onClick={enterStageB}>
                进入阶段 B · 个性阅读
              </button>
            </div>
          )}
        </>
      )}

      {phase === 'stageB' && currentB && (
        <>
          <div className="quiz-progress" aria-hidden>
            {stageB.map((q, i) => (
              <div
                key={q.id}
                className={`quiz-dot soft${i < index ? ' done' : ''}${i === index ? ' current' : ''}`}
              >
                <span />
              </div>
            ))}
          </div>

          <h2 className="quiz-prompt">{currentB.prompt}</h2>

          {currentB.kind === 'choice' && currentB.options && (
            <div className="option-list" role="listbox" aria-label="个性观察选项">
              {currentB.options.map((opt) => {
                let cls = 'option'
                if (softAcked && opt.id === softPick) cls += ' picked soft'
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={cls}
                    disabled={softAcked}
                    onClick={() => ackSoftChoice(opt.id)}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          )}

          {currentB.kind === 'text' && (
            <div className="soft-text-block">
              <textarea
                className="soft-textarea"
                rows={3}
                value={softText}
                disabled={softAcked}
                placeholder={currentB.placeholder}
                onChange={(e) => setSoftText(e.target.value)}
              />
              {!softAcked && (
                <button type="button" className="btn btn-moss btn-block" onClick={ackSoftText}>
                  {softText.trim() ? '记下这一句' : '暂时跳过，继续'}
                </button>
              )}
            </div>
          )}

          {softAcked && (
            <div className="explain-panel">
              <p className="explain-label">个性阅读 · 无对错</p>
              <p className="explain-text">{currentB.reflection}</p>
              <button type="button" className="btn btn-moss btn-block" onClick={nextStageB}>
                {index + 1 >= stageB.length ? '完成探案' : '下一题'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
