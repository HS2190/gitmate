import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { Chip } from '../components/Chip'
import { TextField } from '@hs2190.an/iris-react'
import { Button } from '../components/Button'
import { ROLES, getRole, setRole, type Role } from '../lib/store'
import { looksLikeRepoUrl, repoSlugFromUrl } from '../lib/format'
import { findPath, repoPath } from '../lib/routes'
import { trackEvent } from '../lib/analytics'
import './Home.css'

const EXAMPLES = ['사진 화질 키우기', '이미지 배경 지우기', '회의 녹음 글로 옮기기', '내 컴퓨터에서 AI 쓰기']

export function Home() {
  const navigate = useNavigate()
  const [role, setRoleState] = useState<Role>(() => getRole() ?? '디자이너')
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  const pickRole = (r: Role) => {
    setRoleState(r)
    setRole(r)
  }

  const go = (value: string, entry: 'typed' | 'example' = 'typed') => {
    const v = value.trim()
    if (looksLikeRepoUrl(v)) {
      const slug = repoSlugFromUrl(v)
      if (slug) {
        trackEvent('search_submit', { mode: 'url', role, entry })
        navigate(repoPath(slug, '', role))
        return
      }
    }
    if (v.replace(/\s/g, '').length < 2) {
      setError('하려는 일을 한두 단어 이상 적어 주세요. 예: 사진 화질 키우기')
      return
    }
    setRole(role)
    trackEvent('search_submit', { mode: 'recommend', role, entry })
    navigate(findPath({ q: v, role }))
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    go(text)
  }

  return (
    <>
      <TopBar />
      <main className="page home">
        <h1 className="home__title">
          GitHub에 있는 AI 도구,
          <br />
          한국어로 찾고 바로 써요
        </h1>
        <p className="home__lead">
          하려는 일을 적으면 내 역할에 맞는 도구를 최대 10개 추천해요. 주소를 붙여 넣으면 그 자료를 쉽게 정리해
          드려요.
        </p>

        <section className="home__role" aria-labelledby="home-role">
          <h2 id="home-role" className="home__label">
            나는
          </h2>
          <div className="home__rolerow">
            <div className="home__chips" role="group" aria-labelledby="home-role">
              {ROLES.map((r) => (
                <Chip key={r} label={r} active={r === role} onClick={() => pickRole(r)} />
              ))}
            </div>
            <p className="home__hint">한 번 고르면 다음에 와도 기억해요</p>
          </div>
        </section>

        <form className="home__form" onSubmit={onSubmit} noValidate>
          <label htmlFor="home-input" className="sr-only">
            하려는 일이나 GitHub 주소
          </label>
          <TextField
            id="home-input"
            className="home__input"
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="하려는 일이나 GitHub 주소"
            value={text}
            maxLength={300}
            onChange={(e) => {
              setText(e.target.value)
              if (error) setError('')
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'home-error' : undefined}
          />
          <Button type="submit" size="lg" className="home__submit">
            {looksLikeRepoUrl(text) ? '정리 받기' : '추천 받기'}
          </Button>
          {error && (
            <p id="home-error" className="home__error" role="alert">
              {error}
            </p>
          )}
        </form>

        <section className="home__examples" aria-labelledby="home-ex">
          <h2 id="home-ex" className="home__label">
            이렇게 찾아요
          </h2>
          <div className="home__chips">
            {EXAMPLES.map((ex) => (
              <Chip key={ex} label={ex} onClick={() => go(ex, 'example')} />
            ))}
          </div>
        </section>

        <p className="home__note">
          추천과 정리는 AI가 GitHub 자료를 읽고 만들어요. 중요한 내용은 원문에서 한 번 더 확인해 주세요.
        </p>
      </main>
    </>
  )
}
