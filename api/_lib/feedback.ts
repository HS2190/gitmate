// ============================================================
// 의견 보내기 — 사이트 안에서 받은 의견을 KV 목록(gm:feedback)에 쌓는다.
// 1명(접속 IP) 하루 5번까지, 한국 시간 0시에 다시 채워진다.
// 접속 IP는 횟수를 세는 데만 쓰고 의견과 같이 저장하지 않는다.
// ============================================================

import type { KVLike } from './kv.js'
import { kstDay, nextKstMidnight } from './quota.js'

export const FEEDBACK_DAILY_LIMIT = 5
export const FEEDBACK_MAX_LEN = 500
/** 라이브(production)는 gm:feedback, 미리보기 · 로컬은 gm:feedback:test 에 따로 쌓는다 */
export function feedbackListKey(vercelEnv: string | undefined): string {
  return vercelEnv === 'production' ? 'gm:feedback' : 'gm:feedback:test'
}

export interface FeedbackInput {
  text: string
  q: string
  role: string
  page: string
  from: string
}

export type FeedbackResult =
  | { ok: true; remaining: number }
  | { ok: false; status: number; reason: 'empty' | 'too_long' | 'limited' | 'server_error'; message: string }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function readFeedback(body: Record<string, unknown>): FeedbackInput {
  return {
    text: typeof body.text === 'string' ? body.text.trim() : '',
    q: str(body.q, 80),
    role: str(body.role, 20),
    page: str(body.page, 80),
    from: str(body.from, 20),
  }
}

export async function saveFeedback(kv: KVLike, ip: string, input: FeedbackInput, listKey: string, now = Date.now()): Promise<FeedbackResult> {
  if (!input.text) return { ok: false, status: 400, reason: 'empty', message: '의견을 적어 주세요.' }
  if (input.text.length > FEEDBACK_MAX_LEN)
    return { ok: false, status: 400, reason: 'too_long', message: `${FEEDBACK_MAX_LEN}자 안으로 적어 주세요.` }

  const key = `gm:fb:ip:${kstDay(now)}:${ip}`
  const used = Number(await kv.get(key).catch(() => null)) || 0
  if (used >= FEEDBACK_DAILY_LIMIT)
    return {
      ok: false,
      status: 429,
      reason: 'limited',
      message: `의견은 하루 ${FEEDBACK_DAILY_LIMIT}번까지 보낼 수 있어요. 내일 다시 보내 주세요.`,
    }

  const entry = { at: new Date(now).toISOString(), ...input }
  try {
    await kv.push(listKey, JSON.stringify(entry))
  } catch (err) {
    console.error('[feedback] save failed', (err as Error)?.message)
    return { ok: false, status: 500, reason: 'server_error', message: '저장하지 못했어요. 잠시 뒤 다시 보내 주세요.' }
  }
  const ttl = Math.ceil((nextKstMidnight(now) - now) / 1000) + 3600
  const count = await kv.incr(key, ttl).catch(() => used + 1)
  return { ok: true, remaining: Math.max(0, FEEDBACK_DAILY_LIMIT - count) }
}
