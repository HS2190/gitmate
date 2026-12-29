// 어느 화면에서든 의견 보내기 창을 연다. 창은 App 의 FeedbackHost 하나가 그린다.

type Listener = (from: string) => void
let listener: Listener | null = null

export function openFeedback(from: string): void {
  listener?.(from)
}

export function onOpenFeedback(fn: Listener): () => void {
  listener = fn
  return () => {
    if (listener === fn) listener = null
  }
}
