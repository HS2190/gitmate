import { useEffect, useState } from 'react'
import './LoadingSteps.css'

const STEPS = [
  { title: '후보 찾기', detail: 'GitHub에서 맞을 만한 도구를 고르고 있어요' },
  { title: 'GitHub에서 확인하기', detail: '지금도 관리되는지 보고 있어요' },
  { title: '내 역할에 맞게 정리하기', detail: '쓰는 방식과 조심할 점을 적고 있어요' },
]
/** 단계가 넘어가는 시각(초). 실제 서버 단계와 대략 맞춘 안내용 */
const AT = [0, 4, 9]

export function LoadingSteps() {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const timers = AT.slice(1).map((s, i) => window.setTimeout(() => setStep(i + 1), s * 1000))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])
  return (
    <ol className="ls" aria-label="찾는 단계">
      {STEPS.map((s, i) => {
        const state = i < step ? 'done' : i === step ? 'now' : 'next'
        return (
          <li key={s.title} className={`ls__item ls__item--${state}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="ls__mark" aria-hidden="true">
              {state === 'done' ? '✓' : ''}
            </span>
            <span className="ls__text">
              <span className="ls__title">{s.title}</span>
              {state !== 'next' && <span className="ls__detail">{state === 'done' ? '끝났어요' : s.detail}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="skel-list" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skel">
          <span className="skel__bar skel__bar--title" />
          <span className="skel__bar" />
          <span className="skel__bar skel__bar--short" />
        </div>
      ))}
    </div>
  )
}
