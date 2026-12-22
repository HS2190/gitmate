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
  | 'network_error'

export interface Fallback {
  fallback: true
  reason: FallbackReason
  message: string
  slug?: string
  quota?: Quota
}

const OFFLINE: Fallback = {
  fallback: true,
  reason: 'network_error',
  message: '연결이 불안정해요. 잠시 후 다시 시도해 주세요.',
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
    if (!data) return OFFLINE
    return data
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err
    return OFFLINE
  }
}

export function isFallback(v: unknown): v is Fallback {
  return Boolean(v && typeof v === 'object' && (v as Fallback).fallback === true)
}

export function requestRecommend(
  input: { query: string; role: string; ease?: Ease; offset: number; seen: string[] },
  signal?: AbortSignal,
) {
  return post<RecommendResult>('/api/recommend', input, signal)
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
