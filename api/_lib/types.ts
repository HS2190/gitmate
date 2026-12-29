// ============================================================
// 서버 응답 타입 — 프론트(src/lib/api.ts)가 같은 모양을 쓴다.
// ============================================================

import type { Quota } from './quota.js'

/** 쓰는 방식: 웹에서 바로 · 앱 설치 · 다른 프로그램의 플러그인 · 코드 필요 */
export const USE_TYPES = ['web', 'app', 'plugin', 'code'] as const
export type UseType = (typeof USE_TYPES)[number]

export const PRICES = ['free', 'freemium', 'paid', 'unknown'] as const
export type Price = (typeof PRICES)[number]

export const PLATFORMS = ['웹', 'Mac', 'Windows', 'Linux', 'iPhone', 'Android'] as const
export type Platform = (typeof PLATFORMS)[number]

/** 판단 신호: 조건과 잘 맞음 / 맞는지 확인 필요 / 개발자용 */
export const FITS = ['good', 'check', 'dev_only'] as const
export type Fit = (typeof FITS)[number]

/** 설치 허용 범위 (선택): 웹만 · 앱 설치까지 · 코드 조금까지 */
export const EASES = ['web', 'app', 'code'] as const
export type Ease = (typeof EASES)[number]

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

/** 추천 결과 카드 */
export interface RecCard extends RepoBasics {
  oneLine: string
  fitReason: string
  fit: Fit
  useType: UseType
  price: Price
  platforms: Platform[]
  /** 조심할 점, 칩에 들어갈 짧은 말 (없으면 빈 문자열) */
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

/** 자세히 보기(정리) 결과 */
export interface AnalyzeResult extends RepoBasics {
  live: true
  role: string
  intent: string
  summary: string[]
  fit: Fit
  fitReason: string
  useType: UseType
  price: Price
  platforms: Platform[]
  startSteps: StartStep[]
  pitfalls: Pitfall[]
  tags: string[]
  /** 배포본(릴리스) 페이지 (있을 때만) */
  releasesUrl: string | null
  /** 서버가 사실로 확인한 안내 (보관됨 · 오래 방치 등) */
  notices: string[]
  model: string
  cached: boolean
  quota: Quota
}

export interface RecommendResult {
  items: RecCard[]
  /** 「다른 10개」 요청 때 보낼 offset */
  nextOffset: number
  /** 다른 10개를 더 받을 수 있는지 */
  hasMore: boolean
  /** 이 조건으로 더 찾을 게 없음 (= !hasMore) */
  exhausted: boolean
  /** 하나도 못 찾았을 때 넓혀 볼 설치 범위 (웹만 → 앱 설치까지) */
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

export interface Fallback {
  fallback: true
  reason: FallbackReason
  message: string
  slug?: string
  quota?: Quota
}

export const FALLBACK_STATUS: Record<FallbackReason, number> = {
  no_key: 503,
  bad_url: 400,
  bad_query: 400,
  repo_not_found: 404,
  rate_limited_ip: 429,
  rate_limited_global: 429,
  refused: 422,
  parse_failed: 502,
  ai_busy: 503,
  ai_timeout: 504,
  ai_unavailable: 503,
  server_error: 500,
}

export const FALLBACK_MESSAGE: Record<FallbackReason, string> = {
  no_key: '지금은 실시간 추천을 쓸 수 없어요. 미리 골라 둔 자료를 보여 드릴게요.',
  bad_url: 'GitHub 주소를 알아보지 못했어요. 주소를 다시 확인해 주세요.',
  bad_query: '하려는 일을 한두 단어 이상 적어 주세요.',
  repo_not_found: '공개된 자료를 찾지 못했어요. 주소를 다시 확인해 주세요.',
  rate_limited_ip: '오늘 50번을 다 썼어요. 내일 0시에 다시 50번이 생겨요.',
  rate_limited_global: '오늘은 사용하는 분이 많아 추천을 잠시 멈췄어요. 내일 0시에 다시 열려요.',
  refused: '이 요청은 정리해 드리기 어려워요. 다른 자료나 표현으로 다시 찾아 주세요.',
  parse_failed: '정리하다가 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  ai_busy: '추천 요청이 한꺼번에 몰렸어요. 잠시 뒤 다시 시도하거나, 미리 정리해 둔 자료를 먼저 보세요.',
  ai_timeout: '답을 기다리다 시간이 다 됐어요. 잠시 뒤 다시 시도해 주세요.',
  ai_unavailable: '지금은 실시간 추천을 잠시 쓸 수 없어요. 미리 정리해 둔 자료를 먼저 보세요.',
  server_error: '저희 쪽 문제예요. 잠시 뒤 다시 시도하거나, 미리 정리해 둔 자료를 먼저 보세요.',
}

export function fail(reason: FallbackReason, extra: Partial<Fallback> = {}): Fallback {
  return { fallback: true, reason, message: FALLBACK_MESSAGE[reason], ...extra }
}

/** 역할 · 조건 입력값 정리 (서버 입력 검증) */
export function cleanLabel(v: unknown, max = 20): string {
  return typeof v === 'string' ? v.replace(/[\r\n\t]/g, ' ').trim().slice(0, max) : ''
}
