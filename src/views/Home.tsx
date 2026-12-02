'use client'

import Link from 'next/link'

export function Home() {
  return (
    <section className="hero" aria-label="树木侦探首页">
      <div className="hero-bg" aria-hidden />
      <svg className="hero-silhouettes" viewBox="0 0 400 180" preserveAspectRatio="xMidYMax meet" aria-hidden>
        <g fill="#0f241c">
          <polygon points="40,180 70,40 100,180" />
          <polygon points="90,180 130,20 170,180" />
          <polygon points="160,180 200,55 240,180" />
          <ellipse cx="280" cy="110" rx="48" ry="55" />
          <rect x="272" y="140" width="16" height="40" />
          <ellipse cx="340" cy="120" rx="36" ry="48" />
          <rect x="334" y="145" width="12" height="35" />
          <polygon points="210,180 235,70 260,180" />
        </g>
      </svg>
      <div className="hero-content">
        <h1 className="brand">树木侦探</h1>
        <p className="hero-lead">先识种，再读个性。拍照或上传，像侦探一样观察「这一棵」。</p>
        <div className="cta-row">
          <Link className="btn btn-primary" href="/detective">
            开始探案
          </Link>
          <Link className="btn btn-ghost" href="/learn">
            观察框架
          </Link>
        </div>
      </div>
    </section>
  )
}
