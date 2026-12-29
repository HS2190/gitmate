// ============================================================
// Claude 호출 — 공식 SDK, Claude Haiku 5.5.
// - 생각은 끈다(thinking disabled, effort 'low'). 후보 고르기 · 카드 쓰기 · 정리는
//   깊이 생각할 일이 아니라서 속도를 먼저 본다. Haiku 5.5 는 effort high 이하에서 끌 수 있다.
// - 응답은 JSON 스키마로 강제 (output_config.format)
// - 거절(stop_reason 'refusal')은 서버 쪽 대체가 없으므로 직접 처리
// ============================================================

import Anthropic from '@anthropic-ai/sdk'
import type { ServerEnv } from './env.js'

export const DEFAULT_MODEL = 'claude-haiku-5-5'

export type AskFail = 'no_key' | 'refused' | 'parse_failed' | 'ai_busy' | 'ai_timeout' | 'ai_unavailable'

/**
 * Claude 호출이 던진 오류를 이유별로 나눈다. 예전에는 전부 network_error 로 바꿔서
 * 방문자 인터넷 문제처럼 보였고, 무엇이 실패했는지 기록도 남지 않았다.
 * - ai_busy: 혼잡(529) · 호출 한도(429) · 서버 오류(5xx) · Claude 쪽 연결 실패 → 잠시 뒤 다시 하면 됨
 * - ai_timeout: 정해 둔 시간 안에 답이 오지 않음
 * - ai_unavailable: 키 · 결제 · 모델 설정 문제(400 · 401 · 403 · 404) → 다시 해도 안 됨, 운영자가 고쳐야 함
 */
function classify(err: unknown): AskFail {
  let reason: AskFail = 'ai_busy'
  let status: number | undefined
  if (err instanceof Anthropic.APIConnectionTimeoutError) reason = 'ai_timeout'
  else if (err instanceof Anthropic.APIError) {
    status = err.status
    if (status === 400 || status === 401 || status === 403 || status === 404) reason = 'ai_unavailable'
  }
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
  // Vercel 실행 기록에 남겨, 다음에 같은 일이 생기면 원인을 바로 볼 수 있게 한다
  console.error(`[claude] fail reason=${reason} status=${status ?? '-'} ${msg.replace(/\s+/g, ' ').slice(0, 200)}`)
  return reason
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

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

function params(model: string, opts: { system: string; user: string; schema: Record<string, unknown>; maxTokens: number }) {
  return {
    model,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: [{ role: 'user' as const, content: opts.user }],
    thinking: { type: 'disabled' as const },
    output_config: {
      effort: 'low' as const,
      format: { type: 'json_schema' as const, schema: opts.schema },
    },
  }
}

function logUsage(stop: string | null, usage: { input_tokens: number; output_tokens: number }, extra = '') {
  if (process.env.GM_DEBUG === '1' || process.env.GM_TIMING === '1') {
    console.log(`[claude] ${stop} in=${usage.input_tokens} out=${usage.output_tokens}${extra}`)
  }
}

export async function askJson<T>(env: ServerEnv, opts: AskOptions<T>): Promise<AskResult<T>> {
  if (!env.ANTHROPIC_API_KEY) return { ok: false, reason: 'no_key' }
  const model = env.ANTHROPIC_MODEL || DEFAULT_MODEL
  const c = client(env.ANTHROPIC_API_KEY)

  const once = async (): Promise<AskResult<T>> => {
    let res: Anthropic.Message
    try {
      res = await c.messages.create(params(model, opts))
    } catch (err) {
      return { ok: false, reason: classify(err) }
    }
    logUsage(res.stop_reason, res.usage)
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
  // 거절 · 설정 문제는 같은 요청을 다시 보내도 같으므로 재시도하지 않는다
  if (first.ok || first.reason === 'refused' || first.reason === 'no_key' || first.reason === 'ai_unavailable') return first
  // 혼잡이면 조금 쉬었다가 보낸다
  if (first.reason === 'ai_busy') await wait(1500)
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

// ---- 목록을 하나씩 받기 (스트리밍) ------------------------------
// 응답 JSON 이 { "items": [ {...}, {...} ] } 모양일 때, 항목 하나가 다 써지는 즉시
// onItem 으로 넘긴다. onItem 이 true 를 돌려주면 그 자리에서 멈춘다(남은 글은 안 씀).

/** 글자를 받는 대로 넣으면, 다 닫힌 items[] 항목의 JSON 글을 돌려준다 */
export class ItemScanner {
  private buf = ''
  private pos = 0
  private depth = 0
  private inStr = false
  private esc = false
  private start = -1

  feed(chunk: string): string[] {
    this.buf += chunk
    const out: string[] = []
    for (; this.pos < this.buf.length; this.pos++) {
      const ch = this.buf[this.pos]
      if (this.inStr) {
        if (this.esc) this.esc = false
        else if (ch === '\\') this.esc = true
        else if (ch === '"') this.inStr = false
        continue
      }
      if (ch === '"') this.inStr = true
      else if (ch === '{' || ch === '[') {
        // 깊이 2 = items 배열 안. 여기서 여는 { 가 항목 하나의 시작
        if (ch === '{' && this.depth === 2) this.start = this.pos
        this.depth++
      } else if (ch === '}' || ch === ']') {
        this.depth--
        if (ch === '}' && this.depth === 2 && this.start >= 0) {
          out.push(this.buf.slice(this.start, this.pos + 1))
          this.start = -1
        }
      }
    }
    return out
  }
}

export type StreamResult<I> =
  | { ok: true; items: I[]; stopped: boolean }
  | { ok: false; reason: AskFail }

export interface StreamOptions<I> {
  system: string
  user: string
  schema: Record<string, unknown>
  maxTokens: number
  /** 항목 하나를 검사해 쓸 수 있으면 돌려주고, 아니면 null */
  parseItem: (raw: unknown) => I | null
  /** true 를 돌려주면 받기를 멈춘다 */
  onItem: (item: I) => boolean | void
  /** 밖에서 멈출 때 (다른 묶음에서 10개가 찬 경우 등) */
  signal?: AbortSignal
}

/** 응답 글을 받는 대로 onText 로 넘긴다. onText 가 true 면 멈춤.
 *  아직 글을 하나도 못 받았는데 혼잡으로 실패하면, 1.5초 쉬고 한 번 더 시도한다 */
async function streamRaw(
  env: ServerEnv,
  opts: { system: string; user: string; schema: Record<string, unknown>; maxTokens: number; signal?: AbortSignal },
  onText: (chunk: string) => boolean | void,
): ReturnType<typeof streamRawOnce> {
  const first = await streamRawOnce(env, opts, onText)
  if (first.ok || first.reason !== 'ai_busy' || first.text || opts.signal?.aborted) return first
  await wait(1500)
  if (opts.signal?.aborted) return first
  return streamRawOnce(env, opts, onText)
}

async function streamRawOnce(
  env: ServerEnv,
  opts: { system: string; user: string; schema: Record<string, unknown>; maxTokens: number; signal?: AbortSignal },
  onText: (chunk: string) => boolean | void,
): Promise<{ ok: true; text: string; stopped: boolean; refused: boolean } | { ok: false; reason: AskFail; text: string }> {
  if (!env.ANTHROPIC_API_KEY) return { ok: false, reason: 'no_key', text: '' }
  const model = env.ANTHROPIC_MODEL || DEFAULT_MODEL
  const c = client(env.ANTHROPIC_API_KEY)
  let text = ''
  const ctrl = new AbortController()
  const outer = opts.signal
  const onOuter = () => ctrl.abort()
  if (outer) {
    if (outer.aborted) return { ok: true, text, stopped: true, refused: false }
    outer.addEventListener('abort', onOuter, { once: true })
  }
  try {
    const stream = c.messages.stream(params(model, opts), { signal: ctrl.signal })
    for await (const ev of stream) {
      if (ev.type !== 'content_block_delta' || ev.delta.type !== 'text_delta') continue
      text += ev.delta.text
      if (onText(ev.delta.text) === true) {
        ctrl.abort()
        logUsage('stopped_early', { input_tokens: 0, output_tokens: 0 })
        return { ok: true, text, stopped: true, refused: false }
      }
    }
    const msg = await stream.finalMessage()
    logUsage(msg.stop_reason, msg.usage)
    return { ok: true, text, stopped: false, refused: msg.stop_reason === 'refusal' }
  } catch (err) {
    if (ctrl.signal.aborted) return { ok: true, text, stopped: true, refused: false }
    return { ok: false, reason: classify(err), text }
  } finally {
    outer?.removeEventListener('abort', onOuter)
  }
}

export async function streamItems<I>(env: ServerEnv, opts: StreamOptions<I>): Promise<StreamResult<I>> {
  const once = async (): Promise<StreamResult<I>> => {
    const items: I[] = []
    const scanner = new ItemScanner()
    const r = await streamRaw(env, opts, (chunk) => {
      for (const t of scanner.feed(chunk)) {
        let item: I | null = null
        try {
          item = opts.parseItem(JSON.parse(t))
        } catch {
          item = null
        }
        if (!item) continue
        items.push(item)
        if (opts.onItem(item) === true) return true
      }
    })
    if (!r.ok) return items.length ? { ok: true, items, stopped: false } : { ok: false, reason: r.reason }
    if (r.refused && !items.length) return { ok: false, reason: 'refused' }
    return { ok: true, items, stopped: r.stopped }
  }
  const first = await once()
  if (first.ok || first.reason === 'refused' || first.reason === 'no_key' || opts.signal?.aborted) return first
  return once()
}

/**
 * JSON 을 받으면서, 문자열 배열 하나(key)의 항목이 다 써지는 대로 onString 으로 넘긴다.
 * 끝나면 전체 JSON 을 validate 해서 돌려준다.
 */
export async function streamJsonWithList<T>(
  env: ServerEnv,
  opts: AskOptions<T> & { listKey: string; onString: (s: string) => void },
): Promise<AskResult<T>> {
  let buf = ''
  let sent = 0
  const head = new RegExp(`"${opts.listKey}"\\s*:\\s*\\[`)
  const r = await streamRaw(env, opts, (chunk) => {
    buf += chunk
    const m = head.exec(buf)
    if (!m) return
    // 배열 안의 문자열을 처음부터 다시 훑어, 다 써진 것만 넘긴다 (] 를 만나면 끝)
    const body = buf.slice(m.index + m[0].length)
    const strs: string[] = []
    let i = 0
    while (i < body.length) {
      const c = body[i]
      if (c === ']') break
      if (c !== '"') {
        i++
        continue
      }
      let j = i + 1
      let esc = false
      for (; j < body.length; j++) {
        if (esc) esc = false
        else if (body[j] === '\\') esc = true
        else if (body[j] === '"') break
      }
      if (j >= body.length) break // 아직 쓰는 중
      try {
        strs.push(JSON.parse(body.slice(i, j + 1)))
      } catch {
        /* 건너뜀 */
      }
      i = j + 1
    }
    for (; sent < strs.length; sent++) opts.onString(strs[sent])
  })
  if (!r.ok) return { ok: false, reason: r.reason }
  if (r.refused) return { ok: false, reason: 'refused' }
  try {
    const data = opts.validate(JSON.parse(r.text))
    if (process.env.GM_DEBUG === '1' || process.env.GM_TIMING === '1') console.log(`[claude] list ${opts.listKey}=${sent}`)
    return data ? { ok: true, data, model: env.ANTHROPIC_MODEL || DEFAULT_MODEL } : { ok: false, reason: 'parse_failed' }
  } catch {
    return { ok: false, reason: 'parse_failed' }
  }
}
