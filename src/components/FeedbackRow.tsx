import { TextButton } from '@hs2190.an/iris-react'
import { openFeedback } from '../lib/feedback'
import './FeedbackRow.css'

/** "찾는 게 없었나요? 의견 보내기" 한 줄. 결과 아래 · 오류 화면에서 의견 창을 연다 */
export function FeedbackRow({ lead = '찾는 게 없었나요?', from }: { lead?: string; from: string }) {
  return (
    <p className="fbrow">
      <span>{lead}</span>
      <TextButton tone="brand" size="s" onClick={() => openFeedback(from)}>
        의견 보내기
      </TextButton>
    </p>
  )
}
