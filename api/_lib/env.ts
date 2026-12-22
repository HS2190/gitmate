// ============================================================
// 서버 환경 변수 — Vercel 핸들러와 로컬 dev 서버가 같은 모양으로 넘긴다.
// ============================================================

export interface ServerEnv {
  ANTHROPIC_API_KEY?: string
  /** 기본 claude-haiku-5-5 */
  ANTHROPIC_MODEL?: string
  /** GitHub API 인증(공개 읽기 전용 토큰). 없으면 시간당 60회 제한이라 공개 배포에는 필수 */
  GITHUB_TOKEN?: string
  /** Upstash 등 KV. 없으면 서버 인스턴스 메모리(재시작하면 초기화) */
  KV_REST_API_URL?: string
  KV_REST_API_TOKEN?: string
  /** 1명 하루 사용 횟수 (기본 50) */
  DAILY_LIMIT?: string
  /** 전체 하루 안전 상한 (기본 1000, 사용자에게는 안 보임) */
  GLOBAL_DAILY_LIMIT?: string
}

const KEYS: (keyof ServerEnv)[] = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_MODEL',
  'GITHUB_TOKEN',
  'KV_REST_API_URL',
  'KV_REST_API_TOKEN',
  'DAILY_LIMIT',
  'GLOBAL_DAILY_LIMIT',
]

export function readEnv(src: Record<string, string | undefined>): ServerEnv {
  const env: ServerEnv = {}
  for (const k of KEYS) {
    const v = src[k]
    if (typeof v === 'string' && v.trim()) env[k] = v.trim()
  }
  return env
}
