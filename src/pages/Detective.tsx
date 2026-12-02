import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { pickQuestions, type QuizQuestion, type VisionHint } from '../data/quizBank'
import { cartoonTrees } from '../data/trees'
import { TreeCartoon } from '../components/TreeCartoon'
import { analyzeTreeImage } from '../lib/vision'
import { loadProgress, recordAnswer, startSession, type Progress } from '../lib/storage'

type Phase = 'upload' | 'quiz' | 'done'

export function Detective() {
  const [phase, setPhase] = useState<Phase>('upload')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [hint, setHint] = useState<VisionHint | null>(null)
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [progress, setProgress] = useState<Progress>(() => loadProgress())
  const [reward, setReward] = useState<(typeof cartoonTrees)[0] | null>(null)
  const [busy, setBusy] = useState(false)

  const current = questions[index]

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
      setQuestions(pickQuestions(h))
      setIndex(0)
      setSelected(null)
      setRevealed(false)
      setReward(null)
      startSession()
      setProgress(loadProgress())
      setPhase('quiz')
    } finally {
      setBusy(false)
    }
  }

  const choose = (optionId: string) => {
    if (!current || revealed) return
    setSelected(optionId)
    setRevealed(true)
    const correct = optionId === current.answerId
    const { progress: next, newlyPlanted } = recordAnswer(correct, candidates)
    setProgress(next)
    setReward(newlyPlanted)
  }

  const next = () => {
    if (index + 1 >= questions.length) {
      setPhase('done')
      return
    }
    setIndex((i) => i + 1)
    setSelected(null)
    setRevealed(false)
    setReward(null)
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setHint(null)
    setQuestions([])
    setIndex(0)
    setSelected(null)
    setRevealed(false)
    setReward(null)
    setPhase('upload')
  }

  if (phase === 'upload') {
    return (
      <div className="page">
        <h1 className="page-title">探案现场</h1>
        <p className="page-sub">上传一张树木或树林照片，跟随线索做判断题。</p>
        <div className="mode-badge">教学模式 · 浏览器启发式出题</div>
        <label className="upload-zone">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy}
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <p className="upload-title">{busy ? '正在观察…' : '点此上传照片'}</p>
          <p className="upload-hint">也可从相册选择。不会上传到服务器（本地分析）。</p>
        </label>
      </div>
    )
  }

  if (phase === 'done') {
    return (
      <div className="page">
        <div className="done-panel">
          <h2>本案告一段落</h2>
          <p>
            本回合连击最好可在林地查看。记住：每棵树都有自己的叶、形、皮与立地故事。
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
          连击 <strong>{progress.streak}</strong>
        </span>
        <span>
          {index + 1} / {questions.length}
        </span>
      </div>

      {previewUrl && (
        <div className="preview-wrap">
          <img src={previewUrl} alt="你上传的树木照片" />
        </div>
      )}

      <div className="mode-badge">
        {hint?.mode === 'teaching' ? '教学模式' : '启发式分析'}
        {hint?.leafGuess !== 'unknown' &&
          ` · 叶型线索偏${hint?.leafGuess === 'needle' ? '针叶' : '阔叶'}`}
      </div>

      <div className="quiz-progress" aria-hidden>
        {questions.map((q, i) => (
          <div
            key={q.id}
            className={`quiz-dot${i < index ? ' done' : ''}${i === index ? ' current' : ''}`}
          >
            <span />
          </div>
        ))}
      </div>

      {current && (
        <>
          <h2 className="quiz-prompt">{current.prompt}</h2>
          <div className="option-list" role="listbox" aria-label="选项">
            {current.options.map((opt) => {
              let cls = 'option'
              if (revealed) {
                if (opt.id === current.answerId) cls += ' correct'
                else if (opt.id === selected) cls += ' wrong'
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={cls}
                  disabled={revealed}
                  onClick={() => choose(opt.id)}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          {revealed && (
            <div className="explain-panel">
              <p className="explain-label">
                {selected === current.answerId ? '观察到位' : '换个角度看'}
              </p>
              <p className="explain-text">{current.explain}</p>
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
              <button type="button" className="btn btn-moss btn-block" onClick={next}>
                {index + 1 >= questions.length ? '完成探案' : '下一题'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
