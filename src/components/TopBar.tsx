import { Link } from 'react-router-dom'
import { useSaved } from '../lib/store'
import { openFeedback } from '../lib/feedback'
import './TopBar.css'

interface TopBarProps {
  /** 오른쪽 링크: 담아 둔 자료(기본) 또는 홈으로 */
  right?: 'saved' | 'home'
}

export function TopBar({ right = 'saved' }: TopBarProps) {
  const saved = useSaved()
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <Link to="/" className="topbar__brand" aria-label="깃메이트 홈으로">
          <span className="topbar__dot" aria-hidden="true" />
          <span className="topbar__name">깃메이트</span>
          <span className="topbar__tag">GitHub 자료를 나에게 맞게</span>
        </Link>
        <div className="topbar__right">
          <button type="button" className="topbar__link" onClick={() => openFeedback('topbar')}>
            의견 보내기
          </button>
          {right === 'home' ? (
            <Link to="/" className="topbar__link">
              홈으로
            </Link>
          ) : (
            <Link to="/saved" className="topbar__link">
              담아 둔 자료{saved.length > 0 && <strong> {saved.length}</strong>}
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
