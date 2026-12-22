import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Chip } from '../components/Chip'
import { Button } from '../components/Button'
import { RepoCard } from '../components/RepoCard'
import { StateBlock } from '../components/StateBlock'
import { LoadingSteps, SkeletonCards } from '../components/LoadingSteps'
import {
  isFallback,
  requestRecommend,
  sessionGet,
  sessionSet,
  type Ease,
  type Fallback,
  type Quota,
  type RecCard,
} from '../lib/api'
import { ROLES, isRole, getRole, setRole, isSaved, toggleSaved, useSaved, type Role } from '../lib/store'
import { looksLikeRepoUrl, myOs, repoSlugFromUrl } from '../lib/format'
import { easeFor, findPath, readFind, repoPath, type FindParams } from '../lib/routes'
import { trackEvent } from '../lib/analytics'
import './Find.css'

interface ListState {
  items: RecCard[]
  nextOffset: number
  hasMore: boolean
  suggestEase?: Ease
  quota?: Quota
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; fallback: Fallback }

const USE_OPTIONS: { value: Ease; label: string }[] = [
  { value: 'web', label: '웹에서 바로' },
  { value: 'app', label: '앱 설치' },
  { value: 'code', label: '코드 필요' },
]
const OS_OPTIONS = ['Mac', 'Windows']

/** 서버에 보낼 역할 (「기타」는 일반 사용자로) */
export function serverRole(role: string): string {
  return role === '기타' ? '비개발 직장인' : role
}

/** 화면에 쓰는 역할 (「기타」는 문장에 넣지 않음) */
export function displayRole(role: string): string {
  return role === '기타' ? '' : role
}

function cacheKey(p: FindParams, ease: Ease | undefined) {
  return `gm.find:${p.role}|${ease ?? '-'}|${p.q.toLowerCase()}`
}

function matches(item: RecCard, p: FindParams): boolean {
  if (p.use.length) {
    const kind: Ease = item.useType === 'plugin' ? 'app' : (item.useType as Ease)
    if (!p.use.includes(kind)) return false
  }
  if (p.free && item.price !== 'free') return false
  if (p.os.length) {
    const ok = item.platforms.includes('웹') || p.os.some((o) => item.platforms.includes(o))
    if (!ok) return false
  }
  return true
}

export function Find() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const params = useMemo(() => readFind(search), [search])
  const role: Role = isRole(params.role) ? params.role : (getRole() ?? '디자이너')
  const ease = easeFor(params.use)
  const key = cacheKey({ ...params, role }, ease)

  const [list, setList] = useState<ListState | null>(() => sessionGet<ListState>(key))
  const [phase, setPhase] = useState<Phase>(() => (sessionGet<ListState>(key) ? { kind: 'ready' } : { kind: 'loading' }))
  const [more, setMore] = useState<{ loading: boolean; fallback?: Fallback }>({ loading: false })
  const [text, setText] = useState(params.q)
  const [rolesOpen, setRolesOpen] = useState(false)
  const firstNewRef = useRef<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  useSaved() // 담아 두기 표시를 다시 그리기 위해 구독
  const os = myOs()

  useEffect(() => setText(params.q), [params.q])

  // 조건(검색어 · 역할 · 설치 범위)이 바뀌면 처음 10개를 새로 받는다
  useEffect(() => {
    if (!params.q) {
      navigate('/', { replace: true })
      return
    }
    const cached = sessionGet<ListState>(key)
    if (cached) {
      setList(cached)
      setPhase({ kind: 'ready' })
      return
    }
    const ctrl = new AbortController()
    setList(null)
    setPhase({ kind: 'loading' })
    setMore({ loading: false })
    requestRecommend({ query: params.q, role: serverRole(role), ease, offset: 0, seen: [] }, ctrl.signal)
      .then((res) => {
        if (isFallback(res)) {
          setPhase({ kind: 'error', fallback: res })
          return
        }
        const next: ListState = {
          items: res.items,
          nextOffset: res.nextOffset,
          hasMore: res.hasMore,
          suggestEase: res.suggestEase,
          quota: res.quota,
        }
        setList(next)
        sessionSet(key, next)
        setPhase({ kind: 'ready' })
      })
      .catch(() => undefined)
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // 다른 10개를 받은 뒤 새로 온 첫 카드로 이동
  useEffect(() => {
    const idx = firstNewRef.current
    if (idx === null || !listRef.current) return
    firstNewRef.current = null
    const el = listRef.current.querySelectorAll<HTMLElement>('.rc')[idx]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      el.querySelector<HTMLElement>('.rc__more')?.focus({ preventScroll: true })
    }
  }, [list])

  const loadMore = async () => {
    if (!list || more.loading) return
    setMore({ loading: true })
    trackEvent('more_click', { role, count: list.items.length })
    const res = await requestRecommend({
      query: params.q,
      role: serverRole(role),
      ease,
      offset: list.nextOffset,
      seen: list.items.map((i) => i.slug),
    }).catch(() => null)
    if (!res) {
      setMore({ loading: false })
      return
    }
    if (isFallback(res)) {
      setMore({ loading: false, fallback: res })
      return
    }
    const known = new Set(list.items.map((i) => i.slug.toLowerCase()))
    const added = res.items.filter((i) => !known.has(i.slug.toLowerCase()))
    const visibleBefore = list.items.filter((i) => matches(i, params)).length
    const next: ListState = {
      items: [...list.items, ...added],
      nextOffset: res.nextOffset,
      hasMore: res.hasMore,
      suggestEase: res.suggestEase,
      quota: res.quota,
    }
    if (added.some((i) => matches(i, params))) firstNewRef.current = visibleBefore
    setList(next)
    sessionSet(key, next)
    setMore({ loading: false })
  }

  const update = (patch: Partial<FindParams>) => {
    navigate(findPath({ ...params, role, ...patch }), { replace: false })
  }

  const pickRole = (r: Role) => {
    setRole(r)
    setRolesOpen(false)
    update({ role: r })
  }

  const toggleUse = (u: Ease) => {
    const has = params.use.includes(u)
    update({ use: has ? params.use.filter((x) => x !== u) : [...params.use, u] })
  }

  const toggleOs = (o: string) => {
    const has = params.os.includes(o)
    update({ os: has ? params.os.filter((x) => x !== o) : [...params.os, o] })
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const v = text.trim()
    if (looksLikeRepoUrl(v)) {
      const slug = repoSlugFromUrl(v)
      if (slug) {
        navigate(repoPath(slug, '', role))
        return
      }
    }
    if (v.replace(/\s/g, '').length < 2) {
      inputRef.current?.focus()
      return
    }
    trackEvent('search_submit', { mode: 'recommend', role, from: 'results' })
    update({ q: v })
  }

  const visible = list ? list.items.filter((i) => matches(i, params)) : []
  const hiddenCount = list ? list.items.length - visible.length : 0
  const who = displayRole(role)

  // 지금 걸린 조건을 하나씩 빼는 버튼
  const removers: { label: string; patch: Partial<FindParams> }[] = [
    ...params.use.map((u) => ({
      label: `「${USE_OPTIONS.find((o) => o.value === u)?.label}」 빼기`,
      patch: { use: params.use.filter((x) => x !== u) },
    })),
    ...(params.free ? [{ label: '「무료만」 빼기', patch: { free: false } }] : []),
    ...params.os.map((o) => ({ label: `「${o}」 빼기`, patch: { os: params.os.filter((x) => x !== o) } })),
  ]
  const removerButtons = removers.map((r) => (
    <Button key={r.label} variant="secondary" onClick={() => update(r.patch)}>
      {r.label}
    </Button>
  ))

  const filters = (
    <aside className="find__filters" aria-label="조건">
      <FilterGroup title="나는">
        {ROLES.map((r) => (
          <Chip key={r} label={r} active={r === role} onClick={() => pickRole(r)} />
        ))}
      </FilterGroup>
      <FilterGroup title="쓰는 방식">
        {USE_OPTIONS.map((o) => (
          <Chip key={o.value} label={o.label} active={params.use.includes(o.value)} onClick={() => toggleUse(o.value)} />
        ))}
      </FilterGroup>
      <FilterGroup title="비용">
        <Chip label="무료만" active={params.free} onClick={() => update({ free: !params.free })} />
      </FilterGroup>
      <FilterGroup title="내 컴퓨터">
        {OS_OPTIONS.map((o) => (
          <Chip key={o} label={o} active={params.os.includes(o)} onClick={() => toggleOs(o)} />
        ))}
      </FilterGroup>
    </aside>
  )

  const webOnly = params.use.length === 1 && params.use[0] === 'web'
  const mobileOs = os ?? 'Mac'
  const mobileChips = (
    <div className="find__chiprow" aria-label="조건">
      <div className="find__chips">
        <Chip label={role} active onClick={() => setRolesOpen((v) => !v)} />
        <Chip label="설치 없이" active={webOnly} onClick={() => update({ use: webOnly ? [] : ['web'] })} />
        <Chip label="무료만" active={params.free} onClick={() => update({ free: !params.free })} />
        <Chip label={mobileOs} active={params.os.includes(mobileOs)} onClick={() => toggleOs(mobileOs)} />
      </div>
      {rolesOpen && (
        <div className="find__chips find__roles" role="group" aria-label="역할 바꾸기">
          {ROLES.filter((r) => r !== role).map((r) => (
            <Chip key={r} label={r} onClick={() => pickRole(r)} />
          ))}
        </div>
      )}
    </div>
  )

  let body: ReactNode
  if (phase.kind === 'loading') {
    body = (
      <div className="find__loading">
        <p className="find__status" role="status">
          {who ? `${who} · ` : ''}
          {params.q}에 맞는 도구를 찾고 있어요. 10~20초쯤 걸려요
        </p>
        <LoadingSteps />
        <SkeletonCards />
      </div>
    )
  } else if (phase.kind === 'error') {
    body = <FallbackView fallback={phase.fallback} onRetry={() => navigate(0)} onFocusInput={() => inputRef.current?.focus()} />
  } else if (list && list.items.length === 0) {
    body = (
      <StateBlock
        title="이 조건으로는 찾은 도구가 없어요"
        body={
          list.suggestEase === 'app'
            ? '설치 없이 웹에서 바로 쓰는 도구는 찾지 못했어요. 설치까지 괜찮다면 다시 찾아 드릴게요.'
            : '다른 말로 적어 보거나 조건을 바꿔 보세요.'
        }
        actions={
          <>
            {list.suggestEase === 'app' && (
              <Button size="lg" onClick={() => update({ use: [] })}>
                설치까지 괜찮다면 다시 찾기
              </Button>
            )}
            {list.suggestEase !== 'app' && removerButtons}
            {list.suggestEase !== 'app' && removers.length === 0 && (
              <Button variant="secondary" onClick={() => inputRef.current?.focus()}>
                다른 말로 찾기
              </Button>
            )}
          </>
        }
      />
    )
  } else if (list) {
    body = (
      <>
        <h1 className="find__count">
          {who ? `${who}에게` : '나에게'} 맞는 도구 {visible.length}개
          {hiddenCount > 0 && <span className="find__hidden"> · 조건에 안 맞는 {hiddenCount}개는 숨겼어요</span>}
        </h1>
        {visible.length > 0 ? (
          <div className="find__list" ref={listRef}>
            {visible.map((item) => (
              <RepoCard
                key={item.slug}
                data={{
                  to: repoPath(item.slug, params.q, role),
                  name: item.name,
                  oneLine: item.oneLine,
                  fitReason: item.fitReason,
                  role: who,
                  useType: item.useType,
                  price: item.price,
                  platforms: item.platforms,
                  caution: item.caution,
                  stars: item.stars,
                  pushedAt: item.pushedAt,
                }}
                saved={isSaved(item.slug)}
                onToggleSave={() => {
                  const on = toggleSaved({
                    slug: item.slug,
                    name: item.name,
                    oneLine: item.oneLine,
                    useType: item.useType,
                    price: item.price,
                    platforms: item.platforms,
                    query: params.q,
                    role,
                  })
                  trackEvent('save_toggle', { on, from: 'card' })
                }}
                onOpen={() => trackEvent('detail_open', { from: 'card' })}
              />
            ))}
          </div>
        ) : (
          <StateBlock
            compact
            title="고른 조건에 맞는 도구가 없어요"
            body="조건을 하나 빼면 지금 찾은 도구를 볼 수 있어요."
            actions={removerButtons}
          />
        )}

        {more.fallback ? (
          <FallbackView compact fallback={more.fallback} onRetry={loadMore} onFocusInput={() => inputRef.current?.focus()} />
        ) : list.hasMore ? (
          <div className="find__more">
            <p className="find__morehint">
              {more.loading ? '다른 도구를 찾고 있어요. 10~20초쯤 걸려요' : '여기 없으면 다른 도구를 더 찾아 드려요'}
              {!more.loading && list.quota && list.quota.remaining <= 10 && (
                <span className="find__quota"> · 오늘 {list.quota.remaining}번 남았어요</span>
              )}
            </p>
            <Button variant="secondary" size="lg" onClick={loadMore} disabled={more.loading} aria-busy={more.loading}>
              {more.loading ? '찾는 중…' : '다른 10개 추천 받기'}
            </Button>
          </div>
        ) : (
          visible.length > 0 && (
            <StateBlock
              compact
              title="이 조건으로는 여기까지예요"
              body={`${list.items.length}개를 보여 드렸어요.${removers.length ? ' 조건을 하나 빼면 더 찾을 수 있어요.' : ' 다른 말로 적으면 새로 찾아 드려요.'}`}
              actions={removerButtons}
            />
          )
        )}
        <p className="find__note">AI가 GitHub 자료를 읽고 골랐어요. 설치 전에 원문을 한 번 더 확인해 주세요.</p>
      </>
    )
  }

  return (
    <>
      <TopBar />
      <main className="page find">
        <form className="find__form" onSubmit={onSubmit}>
          <label htmlFor="find-input" className="sr-only">
            하려는 일이나 GitHub 주소
          </label>
          <input
            id="find-input"
            ref={inputRef}
            className="input"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" size="lg" className="find__submit">
            다시 찾기
          </Button>
        </form>
        {mobileChips}
        <div className="find__layout">
          {filters}
          <div className="find__main">{body}</div>
        </div>
      </main>
    </>
  )
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="find__group" role="group" aria-label={title}>
      <h2 className="find__grouptitle">{title}</h2>
      <div className="find__chips">{children}</div>
    </div>
  )
}

export function FallbackView({
  fallback,
  onRetry,
  onFocusInput,
  compact,
}: {
  fallback: Fallback
  onRetry: () => void
  onFocusInput?: () => void
  compact?: boolean
}) {
  const limitActions = (
    <>
      <Link to="/picks" className="sb__link">
        <Button size="lg">미리 정리해 둔 자료 보기</Button>
      </Link>
      <Link to="/saved" className="sb__link">
        <Button variant="secondary" size="lg">
          담아 둔 자료 보기
        </Button>
      </Link>
    </>
  )
  switch (fallback.reason) {
    case 'rate_limited_ip':
      return (
        <StateBlock
          compact={compact}
          title={`오늘 ${fallback.quota?.limit ?? 50}번을 다 썼어요`}
          body={`추천과 정리는 하루 ${fallback.quota?.limit ?? 50}번까지 쓸 수 있어요. 내일 0시에 다시 ${fallback.quota?.limit ?? 50}번이 생겨요.`}
          actions={limitActions}
        />
      )
    case 'rate_limited_global':
      return (
        <StateBlock compact={compact} title="오늘은 추천을 잠시 쉬어요" body={fallback.message} actions={limitActions} />
      )
    case 'no_key':
      return (
        <StateBlock
          compact={compact}
          title="지금은 실시간 추천을 쓸 수 없어요"
          body="미리 정리해 둔 자료로 먼저 살펴보세요."
          actions={limitActions}
        />
      )
    case 'bad_query':
    case 'refused':
      return (
        <StateBlock
          compact={compact}
          title={fallback.reason === 'refused' ? '이 요청은 찾아 드리기 어려워요' : '조금 더 자세히 적어 주세요'}
          body={fallback.message}
          actions={
            onFocusInput && (
              <Button variant="secondary" size="lg" onClick={onFocusInput}>
                다른 말로 찾기
              </Button>
            )
          }
        />
      )
    default:
      return (
        <StateBlock
          compact={compact}
          title="찾다가 문제가 생겼어요"
          body={fallback.message}
          actions={
            <Button variant="secondary" size="lg" onClick={onRetry}>
              다시 시도
            </Button>
          }
        />
      )
  }
}
