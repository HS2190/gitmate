import { useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/Button'
import { StateBlock } from '../components/StateBlock'
import { getRole, isSaved, toggleSaved, useSaved } from '../lib/store'
import { decodeList } from '../lib/share'
import { PRICE_LABEL, USE_LABEL } from '../lib/format'
import { trackEvent } from '../lib/analytics'
import { linkFor } from './Saved'
import './Saved.css'

/** 다른 사람이 보낸 목록 (링크 안에 든 내용만 보여 줌) */
export function Shared() {
  const { search } = useLocation()
  const items = useMemo(() => decodeList(new URLSearchParams(search).get('d')), [search])
  useSaved()
  // 공유 링크로 들어온 사람 (깨진 링크도 count 0으로 남김)
  useEffect(() => {
    trackEvent('shared_open', { count: items?.length ?? 0, ok: Boolean(items) })
  }, [items])

  if (!items) {
    return (
      <>
        <TopBar right="home" />
        <main className="page saved">
          <StateBlock
            title="목록을 열 수 없어요"
            body="링크가 중간에 잘렸거나 바뀐 것 같아요. 보낸 사람에게 링크를 다시 받아 주세요."
            actions={
              <Link to="/" className="sb__link">
                <Button size="lg">홈으로</Button>
              </Link>
            }
          />
        </main>
      </>
    )
  }

  const notSaved = items.filter((i) => !isSaved(i.slug))
  const saveAll = () => {
    notSaved.forEach((i) => toggleSaved(i))
    trackEvent('shared_save', { target: 'all', count: notSaved.length })
  }

  return (
    <>
      <TopBar />
      <main className="page saved">
        <div className="saved__head">
          <div>
            <h1 className="saved__title">공유받은 목록 {items.length}개</h1>
            <p className="saved__lead">보낸 사람이 담아 둔 자료예요. 마음에 드는 건 내 목록에 담을 수 있어요.</p>
          </div>
          <Button variant="secondary" onClick={saveAll} disabled={notSaved.length === 0}>
            {notSaved.length === 0 ? '모두 담았어요' : '전부 내 목록에 담기'}
          </Button>
        </div>
        <ul className="saved__list">
          {items.map((item) => {
            const saved = isSaved(item.slug)
            const tags = [USE_LABEL[item.useType], PRICE_LABEL[item.price]].filter(Boolean).join(' · ')
            return (
              <li key={item.slug} className="saved__row">
                <div className="saved__text">
                  <span className="saved__name">{item.name}</span>
                  {item.oneLine && <span className="saved__line">{item.oneLine}</span>}
                  {tags && <span className="saved__sub">{tags}</span>}
                </div>
                <div className="saved__actions">
                  <button
                    type="button"
                    className={`saved__remove${saved ? '' : ' saved__add'}`}
                    aria-pressed={saved}
                    onClick={() => {
                      toggleSaved(item)
                      trackEvent('shared_save', { target: 'one', saved: !saved })
                    }}
                  >
                    {saved ? '담았어요' : '담기'}
                    <span className="sr-only">: {item.name}</span>
                  </button>
                  <Link to={linkFor({ ...item, role: getRole() ?? item.role })} className="saved__more">
                    자세히 보기 <span aria-hidden="true">→</span>
                    <span className="sr-only">: {item.name}</span>
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="saved__foot">
          자세히 보기를 열면 AI가 내 역할에 맞게 정리해요. 오늘 이미 정리된 자료는 횟수가 줄지 않아요.
        </p>
      </main>
    </>
  )
}
