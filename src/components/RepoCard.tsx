import type React from 'react'
import { Link } from 'react-router-dom'
import type { Price, UseType } from '../lib/api'
import { fmtPlatforms, fmtStars, fmtUpdated, PRICE_LABEL, USE_LABEL } from '../lib/format'
import './RepoCard.css'

export interface RepoCardData {
  /** 자세히 보기 링크 */
  to: string
  name: string
  oneLine: string
  /** "디자이너라면: …" 의 뒤 문장. 없으면 줄을 뺀다 */
  fitReason?: string
  role: string
  useType: UseType
  price: Price
  platforms: string[]
  caution?: string
  stars?: number
  pushedAt?: string
}

interface RepoCardProps {
  data: RepoCardData
  saved: boolean
  onToggleSave: () => void
  onOpen?: () => void
}

/** 「디자이너라면」 을 문장 앞에 이미 붙여 보낸 경우 겹치지 않게 뗀다 */
function reasonText(role: string, reason: string): string {
  const prefix = new RegExp(`^${role}(?:라면|이라면)[,:]?\\s*`)
  return reason.replace(prefix, '')
}

export function RepoCard({ data, saved, onToggleSave, onOpen, order }: RepoCardProps & { order?: number }) {
  const price = PRICE_LABEL[data.price]
  const platforms = fmtPlatforms(data.platforms.filter((p) => p !== '웹'))
  const updated = data.pushedAt ? fmtUpdated(data.pushedAt) : ''
  return (
    <article className="rc" style={order ? ({ '--d': order } as React.CSSProperties) : undefined}>
      <div className="rc__head">
        <h3 className="rc__name">{data.name}</h3>
        <button
          type="button"
          className={`rc__save${saved ? ' rc__save--on' : ''}`}
          aria-pressed={saved}
          onClick={onToggleSave}
        >
          <span key={saved ? 'on' : 'off'} className="rc__savetext">
            {saved ? '담아 뒀어요' : '담아 두기'}
          </span>
        </button>
      </div>
      <p className="rc__one">{data.oneLine}</p>
      {data.fitReason && (
        <p className="rc__why">
          {data.role}라면: {reasonText(data.role, data.fitReason)}
        </p>
      )}
      <ul className="rc__tags" aria-label="쓰는 방식과 비용">
        <li className={`tag${data.useType === 'code' ? ' tag--warn' : ''}`}>{USE_LABEL[data.useType]}</li>
        {price && <li className="tag">{price}</li>}
        {platforms && <li className="tag">{platforms}</li>}
        {data.caution && <li className="tag tag--warn">{data.caution}</li>}
      </ul>
      <div className="rc__foot">
        <span className="rc__meta">
          {data.stars !== undefined && (
            <>
              <span className="star" aria-hidden="true">★</span> {fmtStars(data.stars)}
              {updated && ' · '}
            </>
          )}
          {updated}
        </span>
        <Link to={data.to} className="rc__more" onClick={onOpen}>
          자세히 보기 <span aria-hidden="true">→</span>
          <span className="sr-only">: {data.name}</span>
        </Link>
      </div>
    </article>
  )
}
