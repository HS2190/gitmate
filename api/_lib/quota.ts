// ============================================================
// 하루 사용 한도 — 1명(접속 IP) 하루 50회, 한국 시간 0시에 다시 채워진다.
// AI 를 실제로 부를 때만 1회 쓴다(저장된 결과를 다시 보여 줄 때는 안 씀).
// AI 호출이 실패하면 돌려준다(refund).
// 전체 하루 안전 상한은 사용자에게 보이지 않는 비용 방어선이다.
// ============================================================

import type { ServerEnv } from './env.js'
import type { KVLike } from './kv.js'

export const DEFAULT_DAILY_LIMIT = 50
export const DEFAULT_GLOBAL_LIMIT = 1000

const KST_OFFSET = 9 * 3600 * 1000

export interface Quota {
  limit: number
  used: number
  remaining: number
  /** 다시 채워지는 시각 (ISO, 한국 시간 0시) */
  resetAt: string
}

export type ConsumeResult =
  | { ok: true; quota: Quota; refund: () => Promise<void> }
  | { ok: false; reason: 'rate_limited_ip' | 'rate_limited_global'; quota: Quota }

function num(v: string | undefined, d: number): number {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : d
}

/** 한국 날짜 YYYYMMDD */
export function kstDay(now = Date.now()): string {
  return new Date(now + KST_OFFSET).toISOString().slice(0, 10).replace(/-/g, '')
}

/** 다음 한국 시간 0시 (epoch ms) */
export function nextKstMidnight(now = Date.now()): number {
  const d = new Date(now + KST_OFFSET)
  d.setUTCHours(24, 0, 0, 0)
  return d.getTime() - KST_OFFSET
}

function ttlToReset(now = Date.now()): number {
  // 0시가 지나면 새 날짜 키를 쓰므로, 지난 키는 1시간 여유를 두고 지운다
  return Math.ceil((nextKstMidnight(now) - now) / 1000) + 3600
}

function keys(ip: string, now = Date.now()) {
  const day = kstDay(now)
  return { ip: `gm:q:ip:${day}:${ip}`, global: `gm:q:all:${day}` }
}

function build(limit: number, used: number, now = Date.now()): Quota {
  return {
    limit,
    used: Math.min(used, limit),
    remaining: Math.max(0, limit - used),
    resetAt: new Date(nextKstMidnight(now)).toISOString(),
  }
}

export async function readQuota(kv: KVLike, ip: string, env: ServerEnv): Promise<Quota> {
  const limit = num(env.DAILY_LIMIT, DEFAULT_DAILY_LIMIT)
  const k = keys(ip)
  const used = Number(await kv.get(k.ip).catch(() => null)) || 0
  return build(limit, used)
}

export async function consume(kv: KVLike, ip: string, env: ServerEnv): Promise<ConsumeResult> {
  const limit = num(env.DAILY_LIMIT, DEFAULT_DAILY_LIMIT)
  const globalLimit = num(env.GLOBAL_DAILY_LIMIT, DEFAULT_GLOBAL_LIMIT)
  const now = Date.now()
  const k = keys(ip, now)
  const ttl = ttlToReset(now)

  try {
    const [ipUsed, allUsed] = await Promise.all([kv.get(k.ip), kv.get(k.global)])
    if ((Number(ipUsed) || 0) >= limit) {
      return { ok: false, reason: 'rate_limited_ip', quota: build(limit, limit, now) }
    }
    if ((Number(allUsed) || 0) >= globalLimit) {
      return {
        ok: false,
        reason: 'rate_limited_global',
        quota: build(limit, Number(ipUsed) || 0, now),
      }
    }
    const [used] = await Promise.all([kv.incr(k.ip, ttl), kv.incr(k.global, ttl)])
    let refunded = false
    return {
      ok: true,
      quota: build(limit, used, now),
      refund: async () => {
        if (refunded) return
        refunded = true
        await Promise.all([kv.decr(k.ip), kv.decr(k.global)]).catch(() => undefined)
      },
    }
  } catch {
    // 저장소 오류면 막지 않는다(가용성 우선). 최종 비용 방어선은 콘솔 월 지출 상한.
    return { ok: true, quota: build(limit, 0, now), refund: async () => undefined }
  }
}
