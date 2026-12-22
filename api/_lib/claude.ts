// ============================================================
// Claude 호출 — 공식 SDK, Claude Haiku 5.5.
// - 생각 깊이는 effort 'low' (짧은 정리 · 판정 작업이라 비용 · 속도 우선)
// - 응답은 JSON 스키마로 강제 (output_config.format)
// - 거절(stop_reason 'refusal')은 서버 쪽 대체가 없으므로 직접 처리
// ============================================================

import Anthropic from '@anthropic-ai/sdk'
import type { ServerEnv } from './env.js'

export const DEFAULT_MODEL = 'claude-haiku-5-5'

export type AskFail = 'no_key' | 'refused' | 'parse_failed' | 'network_error'

export type AskResult<T> =
  | { ok: true; data: T; model: string }
  | { ok: false; reason: AskFail }

export interface AskOptions<T> {
  system: string
  user: string
  /** JSON Schema (모든 object 에 additionalProperties:false · required 전부) */
  schema: Record<string, unknown>
  maxTokens: number
  /** 스키마를 통과해도 내용이 비면 null 로 돌려 재시도하게 한다 */
  validate: (raw: unknown) => T | null
}

let cached: { key: string; client: Anthropic } | null = null

function client(apiKey: string): Anthropic {
  if (!cached || cached.key !== apiKey) {
    cached = { key: apiKey, client: new Anthropic({ apiKey, maxRetries: 1, timeout: 40_000 }) }
  }
  return cached.client
}

export async function askJson<T>(env: ServerEnv, opts: AskOptions<T>): Promise<AskResult<T>> {
  if (!env.ANTHROPIC_API_KEY) return { ok: false, reason: 'no_key' }
  const model = env.ANTHROPIC_MODEL || DEFAULT_MODEL
  const c = client(env.ANTHROPIC_API_KEY)

  const once = async (): Promise<AskResult<T>> => {
    let res: Anthropic.Message
    try {
      res = await c.messages.create({
        model,
        max_tokens: opts.maxTokens,
        system: opts.system,
        messages: [{ role: 'user', content: opts.user }],
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema: opts.schema },
        },
      })
    } catch {
      return { ok: false, reason: 'network_error' }
    }
    if (process.env.GM_DEBUG === '1') {
      console.log(`[claude] ${res.stop_reason} in=${res.usage.input_tokens} out=${res.usage.output_tokens}`)
    }
    if (res.stop_reason === 'refusal') return { ok: false, reason: 'refused' }
    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
    if (!text) return { ok: false, reason: 'parse_failed' }
    try {
      const data = opts.validate(JSON.parse(text))
      return data ? { ok: true, data, model } : { ok: false, reason: 'parse_failed' }
    } catch {
      return { ok: false, reason: 'parse_failed' }
    }
  }

  const first = await once()
  // 거절은 같은 요청을 다시 보내도 같으므로 재시도하지 않는다
  if (first.ok || first.reason === 'refused' || first.reason === 'no_key') return first
  return once()
}

// ---- 검증 도우미 ----------------------------------------------

export function str(v: unknown, max = 400): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

export function strList(v: unknown, maxItems: number, maxLen = 200): string[] {
  return Array.isArray(v)
    ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems)
    : []
}

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], d: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : d
}

/** 대시(—)로 문장을 잇지 않는다는 문구 기준에 맞춰 정리 */
export function tidyKo(s: string): string {
  return s.replace(/\s*[—–]\s*/g, ', ').replace(/`/g, '').trim()
}
