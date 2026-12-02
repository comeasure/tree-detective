'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const hideNav = pathname === '/'

  const linkClass = (href: string) => {
    const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
    return `nav-link${active ? ' active' : ''}`
  }

  return (
    <div className="app-shell">
      <main className="app-main">{children}</main>
      {!hideNav && (
        <nav className="bottom-nav" aria-label="主导航">
          <Link href="/" className={linkClass('/')}>
            <strong>归</strong>
            首页
          </Link>
          <Link href="/learn" className={linkClass('/learn')}>
            <strong>读</strong>
            框架
          </Link>
          <Link href="/detective" className={linkClass('/detective')}>
            <strong>查</strong>
            探案
          </Link>
          <Link href="/woodland" className={linkClass('/woodland')}>
            <strong>林</strong>
            林地
          </Link>
        </nav>
      )}
    </div>
  )
}
