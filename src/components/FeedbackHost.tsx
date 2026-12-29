import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { BottomSheet, Button, Popup, TextArea, Toast } from '@hs2190.an/iris-react'
import { onOpenFeedback } from '../lib/feedback'
import { sendFeedback } from '../lib/api'
import { trackEvent } from '../lib/analytics'
import './FeedbackHost.css'

const MAX = 500
const CLOSE_MS = 180
const TOAST_MS = 2800
const MOBILE = '(max-width: 480px)'

/**
 * 의견 보내기 창. 모바일은 아래에서 올라오는 시트, 데스크톱은 가운데 대화상자.
 * 아이리스 BottomSheet · Popup 은 모양만 그리므로 열고 닫기 · Esc · 포커스는 여기서 맡는다.
 */
export function FeedbackHost() {
  const { pathname, search } = useLocation()
  const [from, setFrom] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const [toast, setToast] = useState(false)
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE).matches)
  const panelRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const sp = new URLSearchParams(search)
  const q = pathname === '/find' ? (sp.get('q') ?? '').trim() : ''
  const role = pathname === '/find' ? (sp.get('role') ?? '').trim() : ''

  useEffect(
    () =>
      onOpenFeedback((f) => {
        returnFocus.current = document.activeElement as HTMLElement | null
        setMobile(window.matchMedia(MOBILE).matches)
        setText('')
        setError(undefined)
        setClosing(false)
        setToast(false)
        setFrom(f)
        trackEvent('feedback_open', { from: f })
      }),
    [],
  )

  const close = useCallback(() => {
    if (!from || closing) return
    setClosing(true)
    window.setTimeout(() => {
      setFrom(null)
      setClosing(false)
      returnFocus.current?.focus?.({ preventScroll: true })
    }, CLOSE_MS)
  }, [from, closing])

  // 열려 있는 동안: 뒤 화면 스크롤 막기 · 첫 포커스 · 모바일 키보드 높이만큼 시트 올리기
  useEffect(() => {
    if (!from) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => areaRef.current?.focus({ preventScroll: true }), 60)
    const vv = window.visualViewport
    const lift = () => {
      const el = panelRef.current
      if (!el || !vv) return
      el.style.setProperty('--kb', `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`)
    }
    vv?.addEventListener('resize', lift)
    vv?.addEventListener('scroll', lift)
    return () => {
      document.body.style.overflow = prev
      window.clearTimeout(t)
      vv?.removeEventListener('resize', lift)
      vv?.removeEventListener('scroll', lift)
    }
  }, [from])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(false), TOAST_MS)
    return () => window.clearTimeout(t)
  }, [toast])

  // Esc 로 닫기 · Tab 은 창 안에서만 돈다
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panelRef.current) return
    const items = [...panelRef.current.querySelectorAll<HTMLElement>('textarea, button:not([disabled])')]
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const submit = async () => {
    const body = text.trim()
    if (!body || sending || !from) return
    setSending(true)
    setError(undefined)
    const res = await sendFeedback({ text: body, q, role, page: pathname, from })
    setSending(false)
    if (res.ok) {
      trackEvent('feedback_submit', { from, length: body.length })
      close()
      setToast(true)
    } else {
      trackEvent('feedback_fail', { from, reason: res.reason })
      setError(res.message)
    }
  }

  const content: ReactNode = (
    <>
      <p className="fb__desc">불편했던 점이나 바라는 기능을 적어 주세요.</p>
      <TextArea
        ref={areaRef}
        className="fb__area"
        label="의견"
        placeholder="예: 이런 도구도 추천해 주세요"
        maxLength={MAX}
        showCount
        value={text}
        error={error}
        onChange={(e) => {
          setText(e.target.value)
          if (error) setError(undefined)
        }}
      />
      <p className="fb__note">
        {q ? '지금 보던 검색어와 역할이 같이 전달돼요.' : '지금 보던 화면이 같이 전달돼요.'}
      </p>
    </>
  )
  const actions = (
    <div className="fb__actions">
      <Button variant="outline" tone="neutral" size="l" onClick={close}>
        취소
      </Button>
      <Button size="l" onClick={submit} disabled={!text.trim()} loading={sending}>
        보내기
      </Button>
    </div>
  )

  return (
    <>
      {from && (
        <div className={`fb${mobile ? ' fb--sheet' : ' fb--dialog'}`} data-closing={closing || undefined}>
          <div className="fb__scrim" onClick={close} aria-hidden="true" />
          <div className="fb__panel" ref={panelRef} onKeyDown={onKeyDown}>
            {mobile ? (
              <BottomSheet title="의견 보내기">
                {content}
                {actions}
              </BottomSheet>
            ) : (
              <Popup title="의견 보내기" footer={actions}>
                {content}
              </Popup>
            )}
          </div>
        </div>
      )}
      {toast && (
        <div className="fb-toast">
          <Toast tone="success">의견 고마워요. 꼭 읽어 볼게요.</Toast>
        </div>
      )}
    </>
  )
}
