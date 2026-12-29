import type { ReactNode } from 'react'
import './StateBlock.css'

interface StateBlockProps {
  title: string
  body?: ReactNode
  actions?: ReactNode
  /** 버튼 아래 한 줄 (의견 보내기 등) */
  footer?: ReactNode
  /** 목록 아래에 붙는 작은 형태 */
  compact?: boolean
}

/** 빈 상태 · 한도 · 오류 안내 */
export function StateBlock({ title, body, actions, footer, compact }: StateBlockProps) {
  return (
    <section className={`sb${compact ? ' sb--compact' : ''}`} aria-live="polite">
      <h2 className="sb__title">{title}</h2>
      {body && <p className="sb__body">{body}</p>}
      {actions && <div className="sb__actions">{actions}</div>}
      {footer}
    </section>
  )
}
