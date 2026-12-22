import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/Button'
import { DetailView } from '../components/DetailView'
import { StateBlock } from '../components/StateBlock'
import { SkeletonCards } from '../components/LoadingSteps'
import { isFallback, requestAnalyze, sessionGet, sessionSet, type AnalyzeResult, type Fallback } from '../lib/api'
import { getRole, isRole, isSaved, toggleSaved, useSaved } from '../lib/store'
import { findPath } from '../lib/routes'
import { trackEvent } from '../lib/analytics'
import { FallbackView, displayRole, serverRole } from './Find'

const NOTE = 'AI가 GitHub 소개 문서를 읽고 정리했어요. 원문과 다를 수 있으니 설치 전에 한 번 더 확인해 주세요.'

export function Repo() {
  const { owner = '', name = '' } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const sp = new URLSearchParams(search)
  const q = (sp.get('q') ?? '').slice(0, 80)
  const roleParam = sp.get('role') ?? ''
  const role = isRole(roleParam) ? roleParam : (getRole() ?? '기타')
  const slug = `${owner}/${name}`
  const key = `gm.repo:${slug.toLowerCase()}|${role}|${q.toLowerCase()}`

  const [data, setData] = useState<AnalyzeResult | null>(() => sessionGet<AnalyzeResult>(key))
  const [fallback, setFallback] = useState<Fallback | null>(null)
  useSaved()

  useEffect(() => {
    const cached = sessionGet<AnalyzeResult>(key)
    if (cached) {
      setData(cached)
      return
    }
    const ctrl = new AbortController()
    setData(null)
    setFallback(null)
    requestAnalyze({ url: `https://github.com/${slug}`, role: serverRole(role), intent: q }, ctrl.signal)
      .then((res) => {
        if (isFallback(res)) {
          setFallback(res)
          return
        }
        setData(res)
        sessionSet(key, res)
        trackEvent('detail_ready', { cached: res.cached })
      })
      .catch(() => undefined)
    return () => ctrl.abort()
  }, [key, slug, role, q])

  const crumbs = [
    { label: '홈', to: '/' },
    ...(q ? [{ label: '추천 결과', to: findPath({ q, role }) }] : []),
    { label: data?.name ?? name },
  ]

  let body
  if (fallback) {
    body =
      fallback.reason === 'repo_not_found' || fallback.reason === 'bad_url' ? (
        <StateBlock
          title="이 자료를 찾지 못했어요"
          body="주소가 맞는지, 공개된 저장소인지 확인해 주세요."
          actions={
            <Link to="/" className="sb__link">
              <Button variant="secondary" size="lg">
                홈으로
              </Button>
            </Link>
          }
        />
      ) : (
        <FallbackView fallback={fallback} onRetry={() => navigate(0)} />
      )
  } else if (!data) {
    body = (
      <div className="repo__loading">
        <p role="status" className="repo__status">
          {name} 소개 문서를 읽고 정리하고 있어요. 10초쯤 걸려요
        </p>
        <SkeletonCards count={2} />
      </div>
    )
  } else {
    body = (
      <DetailView
        crumbs={crumbs}
        note={NOTE}
        saved={isSaved(data.slug)}
        onToggleSave={() => {
          const on = toggleSaved({
            slug: data.slug,
            name: data.name,
            oneLine: data.summary[0] ?? '',
            useType: data.useType,
            price: data.price,
            platforms: data.platforms,
            query: q,
            role,
          })
          trackEvent('save_toggle', { on, from: 'detail' })
        }}
        data={{
          name: data.name,
          repoUrl: data.repoUrl,
          homepage: data.homepage,
          releasesUrl: data.releasesUrl,
          stars: data.stars,
          pushedAt: data.pushedAt,
          summary: data.summary,
          useType: data.useType,
          price: data.price,
          platforms: data.platforms,
          role: displayRole(role),
          fitReason: data.fitReason,
          startSteps: data.startSteps,
          pitfalls: data.pitfalls,
          notices: data.notices,
        }}
      />
    )
  }

  return (
    <>
      <TopBar />
      <main className="page">{body}</main>
    </>
  )
}
