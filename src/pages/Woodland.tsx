import { useMemo, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { cartoonTrees } from '../data/trees'
import { TreeCartoon } from '../components/TreeCartoon'
import { loadProgress, type Progress } from '../lib/storage'

export function Woodland() {
  const [progress, setProgress] = useState<Progress>(() => loadProgress())

  useEffect(() => {
    const onFocus = () => setProgress(loadProgress())
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const plantedTrees = useMemo(
    () =>
      progress.planted
        .map((p) => {
          const tree = cartoonTrees.find((t) => t.id === p.treeId)
          return tree ? { ...p, tree } : null
        })
        .filter(Boolean) as Array<{ treeId: string; plantedAt: number; reason: string; tree: (typeof cartoonTrees)[0] }>,
    [progress.planted],
  )

  return (
    <div className="page">
      <h1 className="page-title">我的林地</h1>
      <p className="page-sub">连续答对或解锁线索时，会在这里种下一棵卡通树。</p>

      <div className="woodland-stats">
        <div>
          <b>{progress.planted.length}</b>
          已种植
        </div>
        <div>
          <b>{progress.bestStreak}</b>
          最长连击
        </div>
        <div>
          <b>{progress.totalCorrect}</b>
          累计答对
        </div>
      </div>

      <div className="grove">
        <div className="grove-sky" aria-hidden />
        <div className="grove-ground" aria-hidden />
        {plantedTrees.length === 0 ? (
          <div className="grove-empty">
            <p>
              林地还是空的。
              <br />
              去探案答对题目，第一棵树就会发芽。
            </p>
            <Link className="btn btn-moss" to="/detective" style={{ marginTop: 12, display: 'inline-block' }}>
              去探案
            </Link>
          </div>
        ) : (
          <div className="grove-trees">
            {plantedTrees.map(({ tree, treeId, plantedAt }) => (
              <div key={`${treeId}-${plantedAt}`} className="tree-chip">
                <TreeCartoon tree={tree} size={72} />
                <span>{tree.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {plantedTrees.length > 0 && (
        <div className="unlocked-list">
          <h2 className="page-title" style={{ fontSize: '1.45rem' }}>
            解锁笔记
          </h2>
          {plantedTrees.map(({ tree }) => (
            <div key={tree.id} className="unlocked-item">
              <TreeCartoon tree={tree} size={52} />
              <div>
                <h3>{tree.name}</h3>
                <p>{tree.tip}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
