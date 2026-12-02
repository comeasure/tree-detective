import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Home } from './pages/Home'
import { Learn } from './pages/Learn'
import { Detective } from './pages/Detective'
import { Woodland } from './pages/Woodland'

export default function App() {
  const { pathname } = useLocation()
  const hideNav = pathname === '/'

  return (
    <div className="app-shell">
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/detective" element={<Detective />} />
          <Route path="/woodland" element={<Woodland />} />
        </Routes>
      </main>
      {!hideNav && (
        <nav className="bottom-nav" aria-label="主导航">
          <NavLink to="/" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} end>
            <strong>归</strong>
            首页
          </NavLink>
          <NavLink to="/learn" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <strong>读</strong>
            框架
          </NavLink>
          <NavLink
            to="/detective"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <strong>查</strong>
            探案
          </NavLink>
          <NavLink
            to="/woodland"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <strong>林</strong>
            林地
          </NavLink>
        </nav>
      )}
    </div>
  )
}
