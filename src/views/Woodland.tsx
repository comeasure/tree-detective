'use client'

import { useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import { cartoonTrees } from '../data/trees'
import { TreeCartoon } from '../components/TreeCartoon'
import {
  listBrowsableGroves,
  loadProgress,
  plantedAsCartoon,
  type Progress,
} from '../lib/storage'

export function Woodland() {
  // Avoid SSR/client localStorage mismatch hydration warnings
  const [progress, setProgress] = useState<Progress | null>(null)
  const [viewMonthKey, setViewMonthKey] = useState<string | null>(null)

  useEffect(() => {
    const refresh = () => {
      const p = loadProgress()
      setProgress(p)
      setViewMonthKey((prev) => prev ?? p.groveMonthKey)
    }
    refresh()
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const groves = useMemo(() => (progress ? listBrowsableGroves(progress) : []), [progress])

  const activeGrove = useMemo(() => {
    if (!groves.length) return null
    return groves.find((g) => g.monthKey === viewMonthKey) ?? groves[0]!
  }, [groves, viewMonthKey])

  const plantedTrees = useMemo(() => {
    if (!activeGrove) return []
    return activeGrove.planted.map((p) => ({
      planted: p,
      tree: plantedAsCartoon(p, cartoonTrees),
    }))
  }, [activeGrove])

  if (!progress || !activeGrove) {
    return (
      <div className="page">
        <h1 className="page-title">我的林地</h1>
        <p className="page-sub">正在读取本机进度…</p>
      </div>
    )
  }

  const isCurrent = activeGrove.isCurrent

  return (
    <div className="page">
      <h1 className="page-title">我的林地</h1>
      <p className="page-sub">
        每月一片新林地（类似 Forest）。完成探案后种下一棵卡通树，并盖上日期时间印记；往月林地可回看。
      </p>

      <div className="grove-month-bar" role="tablist" aria-label="林地月份">
        {groves.map((g) => (
          <button
            key={g.monthKey}
            type="button"
            role="tab"
            aria-selected={g.monthKey === activeGrove.monthKey}
            className={`grove-month-chip${g.monthKey === activeGrove.monthKey ? ' active' : ''}${g.isCurrent ? ' current' : ''}`}
            onClick={() => setViewMonthKey(g.monthKey)}
          >
            {g.label.replace('林地', '')}
            <span className="grove-month-count">{g.planted.length}</span>
          </button>
        ))}
      </div>

      <div className="woodland-stats">
        <div>
          <b>{activeGrove.planted.length}</b>
          {isCurrent ? '本月已种' : '当月已种'}
        </div>
        <div>
          <b>{progress.bestStreak}</b>
          最长连击
        </div>
        <div>
          <b>{progress.archivedGroves.length}</b>
          往月存档
        </div>
      </div>

      <div className={`grove${isCurrent ? '' : ' grove-archive'}`}>
        <div className="grove-sky" aria-hidden />
        <div className="grove-ground" aria-hidden />
        <p className="grove-caption">
          {activeGrove.label}
          {isCurrent ? ' · 本月进行中' : ' · 已封存'}
        </p>
        {plantedTrees.length === 0 ? (
          <div className="grove-empty">
            <p>
              {isCurrent ? (
                <>
                  本月林地还是空的。
                  <br />
                  去探案完成识种与个性阅读，第一棵树就会发芽。
                </>
              ) : (
                <>这个月没有种下树。</>
              )}
            </p>
            {isCurrent && (
              <Link className="btn btn-moss" href="/detective" style={{ marginTop: 12, display: 'inline-block' }}>
                去探案
              </Link>
            )}
          </div>
        ) : (
          <div className="grove-trees">
            {plantedTrees.map(({ tree, planted }) => (
              <div key={`${planted.treeId}-${planted.plantedAt}`} className="tree-chip">
                <div className="tree-chip-visual">
                  <TreeCartoon tree={tree} size={72} />
                  {planted.photoThumb ? (
                    <img
                      className="tree-chip-thumb"
                      src={planted.photoThumb}
                      alt=""
                      width={28}
                      height={28}
                    />
                  ) : null}
                </div>
                <span>{planted.label || tree.name}</span>
                {planted.caseStamp ? (
                  <span className="tree-chip-stamp">{planted.caseStamp}</span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {plantedTrees.length > 0 && (
        <div className="unlocked-list">
          <h2 className="page-title" style={{ fontSize: '1.45rem' }}>
            {isCurrent ? '本月解锁笔记' : '当月解锁笔记'}
          </h2>
          {plantedTrees.map(({ tree, planted }) => (
            <div key={`${planted.treeId}-note`} className="unlocked-item">
              <TreeCartoon tree={tree} size={52} />
              <div>
                <h3>{planted.label || tree.name}</h3>
                <p>{planted.tip || tree.tip}</p>
                {planted.caseStamp ? (
                  <p className="unlocked-stamp">探案印记 · {planted.caseStamp}</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
