import { useEffect, useState } from 'react'
import './LoadingSteps.css'

export interface Step {
  title: string
  detail: string
}

const FIND_STEPS: Step[] = [
  { title: '후보 찾기', detail: 'GitHub에서 맞을 만한 도구를 고르고 있어요' },
  { title: 'GitHub에서 확인하기', detail: '지금도 관리되는지 보고 있어요' },
  { title: '내 역할에 맞게 정리하기', detail: '쓰는 방식과 조심할 점을 적고 있어요' },
]

/**
 * 기다리는 동안 지금 어느 단계인지 보여 준다.
 * step: 서버가 알려 준 지금 단계. 없으면 at(초)에 맞춰 넘긴다(안내용).
 */
export function LoadingSteps({
  step: live,
  steps = FIND_STEPS,
  at = [0, 2, 4],
}: {
  step?: number
  steps?: Step[]
  at?: number[]
}) {
  const [timed, setTimed] = useState(0)
  useEffect(() => {
    if (live !== undefined) return
    const timers = at.slice(1).map((s, i) => window.setTimeout(() => setTimed(i + 1), s * 1000))
    return () => timers.forEach((t) => window.clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live])
  const step = live ?? timed
  return (
    <ol className="ls enter" aria-label="찾는 단계">
      {steps.map((s, i) => {
        const state = i < step ? 'done' : i === step ? 'now' : 'next'
        return (
          <li key={s.title} className={`ls__item ls__item--${state}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="ls__mark" aria-hidden="true">
              {state === 'done' && (
                <svg className="ls__check" width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path d="M2 5.2 4.1 7.3 8 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className="ls__text">
              <span className="ls__title">{s.title}</span>
              {state !== 'next' && (
                <span key={state} className="ls__detail">
                  {state === 'done' ? '끝났어요' : s.detail}
                </span>
              )}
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
        <div key={i} className="skel" style={{ animationDelay: `${i * 60}ms` }}>
          <span className="skel__bar skel__bar--title" />
          <span className="skel__bar" />
          <span className="skel__bar skel__bar--short" />
        </div>
      ))}
    </div>
  )
}
