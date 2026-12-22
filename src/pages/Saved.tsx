import { Link } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/Button'
import { StateBlock } from '../components/StateBlock'
import { toggleSaved, useSaved, type SavedItem } from '../lib/store'
import { RESOURCES } from '../data/resources'
import { fmtDate } from '../lib/format'
import { repoPath } from '../lib/routes'
import './Saved.css'

/** 준비 자료에서 담은 것은 준비 자료 화면으로 (횟수를 쓰지 않게) */
function linkFor(item: SavedItem): string {
  if (!item.query) {
    const pick = RESOURCES.find((r) => r.repo.toLowerCase().endsWith(`/${item.slug.toLowerCase()}`))
    if (pick) return `/picks/${pick.id}`
  }
  return repoPath(item.slug, item.query, item.role)
}

export function Saved() {
  const saved = useSaved()
  return (
    <>
      <TopBar right="home" />
      <main className="page saved">
        <h1 className="saved__title">담아 둔 자료 {saved.length}개</h1>
        <p className="saved__lead">이 브라우저에 저장돼요. 로그인은 필요 없어요.</p>
        {saved.length === 0 ? (
          <StateBlock
            title="아직 담아 둔 자료가 없어요"
            body="추천 결과나 자세히 보기에서 「담아 두기」를 누르면 여기에 모여요."
            actions={
              <Link to="/" className="sb__link">
                <Button size="lg">도구 찾으러 가기</Button>
              </Link>
            }
          />
        ) : (
          <ul className="saved__list">
            {saved.map((item) => (
              <li key={item.slug} className="saved__row">
                <div className="saved__text">
                  <span className="saved__name">{item.name}</span>
                  {item.oneLine && <span className="saved__line">{item.oneLine}</span>}
                  <span className="saved__sub">
                    {[item.query || '미리 정리해 둔 자료', fmtDate(item.savedAt)].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <div className="saved__actions">
                  <button type="button" className="saved__remove" onClick={() => toggleSaved(item)}>
                    빼기<span className="sr-only">: {item.name}</span>
                  </button>
                  <Link to={linkFor(item)} className="saved__more">
                    자세히 보기 <span aria-hidden="true">→</span>
                    <span className="sr-only">: {item.name}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
