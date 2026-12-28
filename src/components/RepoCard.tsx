import type React from 'react'
import { Link } from 'react-router-dom'
import { Badge, Icon, TextButton } from '@hs2190.an/iris-react'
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
        <TextButton
          tone={saved ? 'neutral' : 'brand'}
          size="s"
          className="rc__save"
          aria-pressed={saved}
          onClick={onToggleSave}
        >
          <span key={saved ? 'on' : 'off'} className="rc__savetext">
            {saved ? '담아 뒀어요' : '담아 두기'}
          </span>
        </TextButton>
      </div>
      <p className="rc__one">{data.oneLine}</p>
      {data.fitReason && (
        <p className="rc__why">
          {data.role}라면: {reasonText(data.role, data.fitReason)}
        </p>
      )}
      <ul className="rc__tags" aria-label="쓰는 방식과 비용">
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
        {data.caution && (
          <li>
            <Badge tone="warning">{data.caution}</Badge>
          </li>
        )}
      </ul>
      <div className="rc__foot">
        <span className="rc__meta">
          {data.stars !== undefined && (
            <>
              <Icon name="star" size={16} className="star" aria-hidden />
              {fmtStars(data.stars)}
              {updated && ' · '}
            </>
          )}
          {updated}
        </span>
        <Link to={data.to} className="text-link text-link--s rc__more" onClick={onOpen}>
          자세히 보기 <span aria-hidden="true">→</span>
          <span className="sr-only">: {data.name}</span>
        </Link>
      </div>
    </article>
  )
}
