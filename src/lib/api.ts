// ============================================================
// 서버(/api) 호출 — 응답 모양은 api/_lib/types.ts 와 같다.
// ============================================================

export type UseType = 'web' | 'app' | 'plugin' | 'code'
export type Price = 'free' | 'freemium' | 'paid' | 'unknown'
export type Fit = 'good' | 'check' | 'dev_only'
export type Ease = 'web' | 'app' | 'code'

export interface Quota {
  limit: number
  used: number
  remaining: number
  resetAt: string
}

export interface RepoBasics {
  slug: string
  name: string
  repoUrl: string
  homepage: string | null
  descEn: string
  stars: number
  topics: string[]
  pushedAt: string
  license: string | null
}

export interface RecCard extends RepoBasics {
  oneLine: string
  fitReason: string
  fit: Fit
  useType: UseType
  price: Price
  platforms: string[]
  caution: string
}

export interface StartStep {
  title: string
  detail: string
}

export interface Pitfall {
  problem: string
  workaround: string
}

export interface AnalyzeResult extends RepoBasics {
  live: true
  role: string
  intent: string
  summary: string[]
  fit: Fit
  fitReason: string
  useType: UseType
  price: Price
  platforms: string[]
  startSteps: StartStep[]
  pitfalls: Pitfall[]
  tags: string[]
  releasesUrl: string | null
  notices: string[]
  model: string
  cached: boolean
  quota: Quota
}

export interface RecommendResult {
  items: RecCard[]
  nextOffset: number
  hasMore: boolean
  exhausted: boolean
  suggestEase?: Ease
  cached: boolean
  quota: Quota
}

export type FallbackReason =
  | 'no_key'
  | 'bad_url'
  | 'bad_query'
  | 'repo_not_found'
  | 'rate_limited_ip'
  | 'rate_limited_global'
  | 'refused'
  | 'parse_failed'
  | 'ai_busy'
  | 'ai_timeout'
  | 'ai_unavailable'
  | 'server_error'
  /** 방문자 기기에서 서버까지 닿지 못함 (인터넷 끊김 등) */
  | 'network_error'

export interface Fallback {
  fallback: true
  reason: FallbackReason
  message: string
  slug?: string
  quota?: Quota
}

/** 방문자 기기에서 요청이 나가지 못했을 때 */
const OFFLINE: Fallback = {
  fallback: true,
  reason: 'network_error',
  message: '서버까지 요청이 닿지 않았어요. 연결을 확인하고 다시 시도해 주세요.',
}

/** 서버까지는 닿았는데 알아볼 수 있는 답이 오지 않았을 때 (서버가 멈춤 · 중간에 끊김) */
const SERVER_ERROR: Fallback = {
  fallback: true,
  reason: 'server_error',
  message: '저희 쪽 문제예요. 잠시 뒤 다시 시도하거나, 미리 정리해 둔 자료를 먼저 보세요.',
}

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T | Fallback> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
    const data = (await res.json().catch(() => null)) as T | Fallback | null
    if (!data) return SERVER_ERROR
    return data
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    return OFFLINE
  }
}

export function isFallback(v: unknown): v is Fallback {
  return Boolean(v && typeof v === 'object' && (v as Fallback).fallback === true)
}

export type RecommendStage = 'checking' | 'judging'

export interface RecommendInput {
  query: string
  role: string
  ease?: Ease
  offset: number
  seen: string[]
}

/**
 * 추천 받기. 서버가 카드를 하나씩 보내면 onCard 로 바로 넘긴다(스트리밍).
 * 모아 둔 결과 · 한도 초과처럼 바로 끝나는 경우는 보통 JSON 으로 온다.
 */
export async function requestRecommend(
  input: RecommendInput,
  on: { stage?: (s: RecommendStage) => void; card?: (c: RecCard) => void } = {},
  signal?: AbortSignal,
): Promise<RecommendResult | Fallback> {
  let res: Response
  try {
    res = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, stream: true }),
      signal,
    })
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    return OFFLINE
  }
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('ndjson') || !res.body) {
    const data = (await res.json().catch(() => null)) as RecommendResult | Fallback | null
    return data ?? SERVER_ERROR
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let end: RecommendResult | Fallback | null = null
  const handle = (line: string) => {
    if (!line.trim()) return
    let o: { type?: string; stage?: RecommendStage; card?: RecCard; result?: RecommendResult; fallback?: Fallback }
    try {
      o = JSON.parse(line)
    } catch {
      return
    }
    if (o.type === 'stage' && o.stage) on.stage?.(o.stage)
    else if (o.type === 'card' && o.card) on.card?.(o.card)
    else if (o.type === 'done' && o.result) end = o.result
    else if (o.type === 'error' && o.fallback) end = o.fallback
  }
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      let nl: number
      while ((nl = buf.indexOf('\n')) >= 0) {
        handle(buf.slice(0, nl))
        buf = buf.slice(nl + 1)
      }
    }
    handle(buf)
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    // 받던 중에 끊김: 기기가 오프라인이면 방문자 쪽, 아니면 서버 쪽
    if (!end) return navigator.onLine === false ? OFFLINE : SERVER_ERROR
  }
  // 마지막 줄(done · error) 없이 끝남 = 서버가 중간에 멈춘 것
  return end ?? SERVER_ERROR
}

export function requestAnalyze(
  input: { url: string; role: string; intent?: string },
  signal?: AbortSignal,
) {
  return post<AnalyzeResult>('/api/analyze', input, signal)
}

// ---- 화면 이동 사이에 결과를 다시 부르지 않도록 세션에 잠깐 둔다 ----

export function sessionGet<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function sessionSet(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 저장 공간이 없거나 막힌 환경은 무시 */
  }
}

// ------------------------------------------------------------
// 의견 보내기
// ------------------------------------------------------------

export interface FeedbackInput {
  text: string
  q: string
  role: string
  page: string
  from: string
}

export type FeedbackResponse =
  | { ok: true; remaining: number }
  | { ok: false; reason: 'empty' | 'too_long' | 'limited' | 'server_error' | 'network_error'; message: string }

export async function sendFeedback(input: FeedbackInput): Promise<FeedbackResponse> {
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    const data = (await res.json().catch(() => null)) as FeedbackResponse | null
    if (data && typeof data.ok === 'boolean') return data
    return { ok: false, reason: 'server_error', message: '저장하지 못했어요. 잠시 뒤 다시 보내 주세요.' }
  } catch {
    return { ok: false, reason: 'network_error', message: '서버까지 닿지 않았어요. 연결을 확인하고 다시 보내 주세요.' }
  }
}
