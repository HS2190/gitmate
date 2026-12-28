import { Link } from 'react-router-dom'
import { Badge, Icon, InlineMessage, TextButton } from '@hs2190.an/iris-react'
import { Button } from './Button'
import type { Pitfall, Price, StartStep, UseType } from '../lib/api'
import { fmtPlatforms, fmtStars, fmtUpdated, PRICE_LABEL, USE_LABEL } from '../lib/format'
import { trackEvent } from '../lib/analytics'
import { useCopy } from '../lib/share'
import './DetailView.css'

export interface DetailData {
  name: string
  repoUrl: string
  homepage: string | null
  releasesUrl: string | null
  stars?: number
  pushedAt?: string
  summary: string[]
  useType: UseType
  price: Price
  platforms: string[]
  /** 문장 앞에 붙일 역할 (비면 「이렇게 써요」) */
  role: string
  fitReason: string
  startSteps: StartStep[]
  pitfalls: Pitfall[]
  notices: string[]
}

interface DetailViewProps {
  data: DetailData
  crumbs: { label: string; to?: string }[]
  saved: boolean
  onToggleSave: () => void
  note: string
}

/** 「디자이너라면, …」 처럼 역할이 문장 앞에 붙어 오면 뗀다 (제목에 이미 있음) */
function stripRole(s: string): string {
  return s.replace(/^[^\s,:]{1,12}(?:\s[^\s,:]{1,8})?(?:이)?라면[,:]?\s*/, '')
}

function primaryAction(d: DetailData): { label: string; href: string } | null {
  if (d.useType === 'web' && d.homepage) return { label: '웹사이트에서 바로 쓰기', href: d.homepage }
  if (d.homepage && (d.useType === 'app' || d.useType === 'plugin'))
    return { label: '공식 사이트에서 내려받기', href: d.homepage }
  if (d.releasesUrl && d.useType !== 'code') return { label: '내려받기 페이지 열기', href: d.releasesUrl }
  if (d.homepage) return { label: '공식 사이트 열기', href: d.homepage }
  return null
}

export function DetailView({ data, crumbs, saved, onToggleSave, note }: DetailViewProps) {
  const price = PRICE_LABEL[data.price]
  const platforms = fmtPlatforms(data.platforms, 4)
  const updated = data.pushedAt ? fmtUpdated(data.pushedAt) : ''
  const primary = primaryAction(data)
  const repoText = data.repoUrl.replace(/^https?:\/\//, '')
  const { state: copyState, copy } = useCopy()
  const shareLink = async () => {
    const ok = await copy(window.location.href)
    trackEvent('share_copy', { target: 'repo', ok })
  }

  return (
    <div className="dv">
      <nav className="dv__crumb" aria-label="이동 경로">
        {crumbs.map((c, i) => (
          <span key={i} className="dv__crumbitem">
            {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
            {i < crumbs.length - 1 && <span aria-hidden="true"> / </span>}
          </span>
        ))}
      </nav>

      <article className="dv__card">
        <header className="dv__head">
          <h1 className="dv__name">{data.name}</h1>
          <p className="dv__meta">
            {repoText}
            {data.stars !== undefined && (
              <>
                {' · '}
                <Icon name="star" size={14} className="star" />
                {fmtStars(data.stars)}
              </>
            )}
            {updated && ` · ${updated}`}
          </p>
        </header>

        {data.notices.length > 0 && (
          <InlineMessage tone="neutral" className="dv__notice">
            {data.notices.map((n) => (
              <span key={n} className="dv__line">
                {n}
              </span>
            ))}
          </InlineMessage>
        )}

        <div className="dv__summary">
          {data.summary.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>

        <ul className="dv__tags" aria-label="쓰는 방식과 비용">
          <li>
            <Badge tone={data.useType === 'code' ? 'warning' : 'neutral'}>{USE_LABEL[data.useType]}</Badge>
          </li>
          {price && (
            <li>
              <Badge>{price}</Badge>
            </li>
          )}
          {platforms && (
            <li>
              <Badge>{platforms}</Badge>
            </li>
          )}
        </ul>

        {data.fitReason && (
          <section className="dv__section">
            <h2 className="dv__h2 dv__h2--accent">{data.role ? `${data.role}라면` : '이렇게 써요'}</h2>
            <p className="dv__fit">{stripRole(data.fitReason)}</p>
          </section>
        )}

        {data.startSteps.length > 0 && (
          <section className="dv__section">
            <h2 className="dv__h2">시작하는 법</h2>
            <ol className="dv__steps">
              {data.startSteps.map((s, i) => (
                <li key={i}>
                  <span className="dv__num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="dv__steptext">
                    {s.title && <strong>{s.title}</strong>}
                    <span>{s.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {data.pitfalls.length > 0 && (
          <InlineMessage tone="warning" overline="여기서 막힐 수 있어요" className="dv__warn">
            {data.pitfalls.map((p, i) => (
              <span key={i} className="dv__pit">
                <strong className="dv__problem">{p.problem}</strong>
                {p.workaround && <span className="dv__line">넘어가는 법: {p.workaround}</span>}
              </span>
            ))}
          </InlineMessage>
        )}

        <div className="dv__actions">
          {primary && (
            <a
              href={primary.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-link"
              onClick={() => trackEvent('outbound_click', { target: 'primary', label: primary.label })}
            >
              {primary.label} <span aria-hidden="true">↗</span>
              <span className="sr-only"> (새 창)</span>
            </a>
          )}
          <Button variant="secondary" size="lg" aria-pressed={saved} onClick={onToggleSave}>
            <span key={saved ? 'on' : 'off'} className="dv__swap">
              {saved ? '담아 뒀어요' : '담아 두기'}
            </span>
          </Button>
          <a
            href={data.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link dv__gh"
            onClick={() => trackEvent('outbound_click', { target: 'github' })}
          >
            GitHub 원문 보기 <span aria-hidden="true">↗</span>
            <span className="sr-only"> (새 창, 영어)</span>
          </a>
          <TextButton tone="neutral" className="dv__copy" onClick={shareLink}>
            <span key={copyState} className="dv__swap">
              {copyState === 'done' ? '링크를 복사했어요' : copyState === 'failed' ? '복사하지 못했어요' : '링크 복사'}
            </span>
          </TextButton>
          <span className="sr-only" role="status">
            {copyState === 'done' ? '링크를 복사했어요' : copyState === 'failed' ? '복사하지 못했어요' : ''}
          </span>
        </div>

        <p className="dv__note">{note}</p>
      </article>
    </div>
  )
}
