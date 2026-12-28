import { Badge, Chip as IrisChip } from '@hs2190.an/iris-react'
import './Chip.css'

interface ChipProps {
  label: string
  emoji?: string
  active?: boolean
  onClick?: () => void
  /** 선택 컨트롤이 아닌 순수 표시용 (조건 요약 등) */
  readOnly?: boolean
}

/** 고르기 = 아이리스 Chip(Outline), 표시만 = 아이리스 Badge */
export function Chip({ label, emoji, active, onClick, readOnly }: ChipProps) {
  const content = (
    <>
      {emoji && <span aria-hidden="true">{emoji}</span>}
      {label}
    </>
  )
  if (readOnly) return <Badge className="gm-chip">{content}</Badge>
  return (
    <IrisChip type="button" selected={Boolean(active)} onClick={onClick} className="gm-chip">
      {content}
    </IrisChip>
  )
}
