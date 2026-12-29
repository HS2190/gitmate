import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Home } from './pages/Home'
import { Find } from './pages/Find'
import { Repo } from './pages/Repo'
import { Picks, PickDetail } from './pages/Picks'
import { Saved } from './pages/Saved'
import { Shared } from './pages/Shared'
import { ScrollToTop } from './components/ScrollToTop'
import { FeedbackHost } from './components/FeedbackHost'
import { repoSlugFromUrl } from './lib/format'

/** 예전 주소(/analyze?url=…)로 들어오면 새 자세히 보기로 */
function LegacyAnalyze() {
  const { search } = useLocation()
  const slug = repoSlugFromUrl(new URLSearchParams(search).get('url') ?? '')
  return <Navigate to={slug ? `/repo/${slug}` : '/'} replace />
}

export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<Find />} />
        <Route path="/repo/:owner/:name" element={<Repo />} />
        <Route path="/picks" element={<Picks />} />
        <Route path="/picks/:id" element={<PickDetail />} />
        <Route path="/resource/:id" element={<LegacyResource />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/shared" element={<Shared />} />
        <Route path="/analyze" element={<LegacyAnalyze />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <FeedbackHost />
    </HashRouter>
  )
}

/** 예전 준비 자료 주소(/resource/:id)는 새 주소로 */
function LegacyResource() {
  const { pathname } = useLocation()
  return <Navigate to={pathname.replace('/resource/', '/picks/')} replace />
}
