import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  buildSpeciesIdentity,
  pickStageAQuestions,
  pickStageBQuestions,
  type QuizQuestion,
  type SoftQuestion,
  type VisionHint,
} from '../data/quizBank'
import { cartoonTrees } from '../data/trees'
import { TreeCartoon } from '../components/TreeCartoon'
import { analyzeTreeImage } from '../lib/vision'
import { loadProgress, settleCase, startSession, type Progress } from '../lib/storage'

type Phase = 'upload' | 'stageA' | 'identify' | 'stageB' | 'done'

type SpeciesId = ReturnType<typeof buildSpeciesIdentity>

export function Detective() {
  const [phase, setPhase] = useState<Phase>('upload')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [hint, setHint] = useState<VisionHint | null>(null)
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
  const [reward, setReward] = useState<(typeof cartoonTrees)[0] | null>(null)
  const [busy, setBusy] = useState(false)

  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const currentA = stageA[index]
  const currentB = stageB[index]

  const candidates = useMemo(() => {
    if (!hint) return cartoonTrees
    if (hint.leafGuess === 'needle') {
      return [
        ...cartoonTrees.filter((t) => t.leafType === 'needle'),
        ...cartoonTrees.filter((t) => t.leafType !== 'needle'),
      ]
    }
    if (hint.leafGuess === 'broad') {
      return [
        ...cartoonTrees.filter((t) => t.leafType === 'broad'),
        ...cartoonTrees.filter((t) => t.leafType !== 'broad'),
      ]
    }
    return cartoonTrees
  }, [hint])

  const onFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    setBusy(true)
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      const { previewUrl: url, hint: h } = await analyzeTreeImage(file)
      setPreviewUrl(url)
      setHint(h)
      setStageA(pickStageAQuestions(h))
      setStageB(pickStageBQuestions())
      setSpecies(buildSpeciesIdentity(h))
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
      startSession()
      setProgress(loadProgress())
      setPhase('stageA')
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
    const { progress: next, newlyPlanted } = settleCase({
      stageACorrectCount,
      stageATotal: stageA.length,
      speciesCorrect,
      candidates,
    })
    setProgress(next)
    setReward(newlyPlanted)
  }

  const enterStageB = () => {
    setIndex(0)
    setSoftPick(null)
    setSoftText('')
    setSoftAcked(false)
    setReward(null)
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

  const nextStageB = () => {
    if (index + 1 >= stageB.length) {
      setPhase('done')
      return
    }
    setIndex((i) => i + 1)
    setSoftPick(null)
    setSoftText('')
    setSoftAcked(false)
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setHint(null)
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
    setPhase('upload')
  }

  if (phase === 'upload') {
    return (
      <div className="page">
        <h1 className="page-title">探案现场</h1>
        <p className="page-sub">
          拍一张或选一张树木照片。先走「侦探识种」，再走「个性阅读」——树名是线索，不是终点。
        </p>
        <div className="mode-badge">教学模式 · 两阶段观察</div>

        <div className="stage-map" aria-label="探案两阶段">
          <div className="stage-map-item">
            <span className="stage-map-tag">A</span>
            <div>
              <strong>侦探识种</strong>
              <p>叶型、树形、树皮等标准线索 → 最后猜树种</p>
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
            <p className="upload-title">{busy ? '正在观察…' : '拍照识别'}</p>
            <p className="upload-hint">打开相机拍摄这一棵树</p>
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
            <p className="upload-title">{busy ? '正在观察…' : '相册上传'}</p>
            <p className="upload-hint">从相册或文件中选择</p>
          </label>
        </div>
        <p className="capture-footnote">照片仅在本机分析，不会上传到服务器（未配置外部视觉 API 时）。</p>
      </div>
    )
  }

  if (phase === 'done') {
    return (
      <div className="page">
        <div className="done-panel">
          <h2>本案告一段落</h2>
          <p>
            你完成了识种与个性阅读两程。记住：即使两棵相邻的银杏，立地与姿势也可能截然不同——读树，是读「这一棵」。
          </p>
          <div className="cta-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn-moss" onClick={reset}>
              再探一棵
            </button>
            <Link className="btn btn-primary" to="/woodland">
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
                  <p className="explain-label">观察笔记（暂不揭晓对错）</p>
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
            综合前面的叶型、树形、树皮与分枝线索，从下列常见树种里选出你的判断。答完才会揭晓参考答案，并结算林地奖励。
          </p>
          <div className="option-list" role="listbox" aria-label="树种选项">
            {species.options.map((opt) => {
              let cls = 'option'
              if (speciesRevealed) {
                if (opt.id === species.answerId) cls += ' correct'
                else if (opt.id === speciesPick) cls += ' wrong'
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
                </button>
              )
            })}
          </div>

          {speciesRevealed && (
            <div className="explain-panel">
              <p className="explain-label">
                {speciesPick === species.answerId ? '推断接近参考答案' : '换个角度看线索'}
              </p>
              <p className="explain-text">{species.explain}</p>
              {reward && (
                <div className="reward-toast">
                  <TreeCartoon tree={reward} size={48} />
                  <p>
                    在「我的林地」种下了 <strong>{reward.name}</strong>！
                    <br />
                    {reward.tip}
                  </p>
                </div>
              )}
              {!reward && (
                <p className="explain-text muted-note">
                  本次未种新树。多观察几轮线索，或答对树种推断，林地会陆续长起来。
                </p>
              )}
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
