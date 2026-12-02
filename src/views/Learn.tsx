'use client'

import { useState } from 'react'
import { knowledgeTopics } from '../data/knowledge'
import { markTopicRead } from '../lib/storage'

export function Learn() {
  const [openId, setOpenId] = useState<string | null>(knowledgeTopics[0]?.id ?? null)

  const toggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id))
    markTopicRead(id)
  }

  return (
    <div className="page">
      <h1 className="page-title">如何阅读一棵树</h1>
      <p className="page-sub">八个观察入口。点开细读一句，再到林子里练习。</p>
      <div className="topic-list">
        {knowledgeTopics.map((t) => {
          const open = openId === t.id
          return (
            <article key={t.id} className={`topic${open ? ' open' : ''}`}>
              <button type="button" className="topic-head" onClick={() => toggle(t.id)} aria-expanded={open}>
                <span className="topic-icon" aria-hidden>
                  {t.icon}
                </span>
                <span>
                  <h2 className="topic-title">{t.title}</h2>
                  <p className="topic-summary">{t.summary}</p>
                </span>
                <span className="topic-chevron" aria-hidden>
                  ›
                </span>
              </button>
              <p className="topic-detail">{t.detail}</p>
            </article>
          )
        })}
      </div>
    </div>
  )
}
