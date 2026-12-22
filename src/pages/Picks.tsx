// 미리 정리해 둔 자료 — 실시간 추천을 못 쓸 때(키 없음 · 오늘 한도 다 씀) 보는 목록과 자세히 보기

import { Link, useParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/Button'
import { RepoCard } from '../components/RepoCard'
import { DetailView } from '../components/DetailView'
import { StateBlock } from '../components/StateBlock'
import { RESOURCES, getResource, type Difficulty, type Resource, type Role as PickRole } from '../data/resources'
import { getRole, isSaved, toggleSaved, useSaved } from '../lib/store'
import type { UseType } from '../lib/api'
import { tidy } from '../lib/format'
import { trackEvent } from '../lib/analytics'
import './Picks.css'

const USE_BY_DIFFICULTY: Record<Difficulty, UseType> = {
  '설치 없이 웹에서': 'web',
  '앱 설치 OK': 'app',
  '코드 조금 OK': 'code',
}

/** 준비 자료는 역할 4개(디자이너 · 기획자 · 개발자 · 기타)로 쓰여 있다 */
function pickRole(): PickRole {
  const r = getRole()
  return r === '디자이너' || r === '기획자' || r === '개발자' ? r : '기타'
}

function slugOf(r: Resource) {
  return r.repo.replace('https://github.com/', '')
}

function shortName(r: Resource) {
  return r.name.split('/').pop()?.trim() ?? r.name
}

function save(r: Resource) {
  const on = toggleSaved({
    slug: slugOf(r),
    name: shortName(r),
    oneLine: tidy(r.summaryKo[0]),
    useType: USE_BY_DIFFICULTY[r.difficulty],
    price: 'unknown',
    platforms: [],
    query: '',
    role: getRole() ?? '기타',
  })
  trackEvent('save_toggle', { on, from: 'picks' })
}

export function Picks() {
  useSaved()
  const role = pickRole()
  const who = role === '기타' ? '' : role
  return (
    <>
      <TopBar />
      <main className="page picks">
        <h1 className="picks__title">미리 정리해 둔 자료</h1>
        <p className="picks__lead">자주 찾는 AI 도구 {RESOURCES.length}개를 미리 한국어로 정리해 뒀어요. 횟수를 쓰지 않아요.</p>
        <div className="picks__list">
          {RESOURCES.map((r) => (
            <RepoCard
              key={r.id}
              data={{
                to: `/picks/${r.id}`,
                name: shortName(r),
                oneLine: tidy(r.summaryKo[0]),
                fitReason: tidy(r.applyByRole[role][0]),
                role: who,
                useType: USE_BY_DIFFICULTY[r.difficulty],
                price: 'unknown',
                platforms: [],
                stars: r.stars,
              }}
              saved={isSaved(slugOf(r))}
              onToggleSave={() => save(r)}
            />
          ))}
        </div>
      </main>
    </>
  )
}

export function PickDetail() {
  const { id = '' } = useParams()
  useSaved()
  const r = getResource(id)
  if (!r) {
    return (
      <>
        <TopBar />
        <main className="page">
          <StateBlock
            title="자료를 찾지 못했어요"
            actions={
              <Link to="/picks" className="sb__link">
                <Button variant="secondary" size="lg">
                  목록으로
                </Button>
              </Link>
            }
          />
        </main>
      </>
    )
  }
  const role = pickRole()
  return (
    <>
      <TopBar />
      <main className="page">
        <DetailView
          crumbs={[{ label: '홈', to: '/' }, { label: '미리 정리해 둔 자료', to: '/picks' }, { label: shortName(r) }]}
          note="GitHub 소개 문서를 바탕으로 미리 정리했어요. 내용이 바뀌었을 수 있으니 설치 전에 원문을 한 번 더 확인해 주세요."
          saved={isSaved(slugOf(r))}
          onToggleSave={() => save(r)}
          data={{
            name: shortName(r),
            repoUrl: r.repo,
            homepage: null,
            releasesUrl: null,
            stars: r.stars,
            summary: r.summaryKo.map(tidy),
            useType: USE_BY_DIFFICULTY[r.difficulty],
            price: 'unknown',
            platforms: [],
            role: role === '기타' ? '' : role,
            fitReason: r.applyByRole[role].map(tidy).join(' '),
            startSteps: [],
            pitfalls: [{ problem: tidy(r.pitfall), workaround: '' }],
            notices: [],
          }}
        />
      </main>
    </>
  )
}
