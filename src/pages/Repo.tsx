import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/Button'
import { DetailView } from '../components/DetailView'
import { StateBlock } from '../components/StateBlock'
import { LoadingSteps, SkeletonCards, type Step } from '../components/LoadingSteps'

const DETAIL_STEPS: Step[] = [
  { title: '소개 문서 읽기', detail: 'GitHub에 있는 설명을 읽고 있어요' },
  { title: '내 역할에 맞게 고르기', detail: '어디에 쓰면 좋을지 보고 있어요' },
  { title: '시작하는 법 정리하기', detail: '순서와 막힐 만한 곳을 적고 있어요' },
]
import { isFallback, requestAnalyze, sessionGet, sessionSet, type AnalyzeResult, type Fallback } from '../lib/api'
import { getRole, isRole, isSaved, toggleSaved, useSaved } from '../lib/store'
import { findPath } from '../lib/routes'
import { trackEvent, trackFallback } from '../lib/analytics'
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
          trackFallback(res.reason, 'detail')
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
      <div className="repo__loading enter">
        <p role="status" className="repo__status">
          {name} 소개 문서를 읽고 정리하고 있어요. 10초쯤 걸려요
        </p>
        <LoadingSteps steps={DETAIL_STEPS} at={[0, 2.5, 6]} />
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
