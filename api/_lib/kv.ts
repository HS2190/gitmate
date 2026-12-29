// ============================================================
// 저장소 — KV(Upstash REST) 가 있으면 KV, 없으면 모듈 메모리.
// 메모리는 서버 인스턴스가 살아 있는 동안만 유지된다. 공개 배포에서
// 하루 한도가 실제로 걸리려면 KV 연결이 필요하다.
// ============================================================

import type { ServerEnv } from './env.js'

export interface KVLike {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlSeconds: number): Promise<void>
  incr(key: string, ttlSeconds: number): Promise<number>
  decr(key: string): Promise<number>
  /** 목록 끝에 붙이기 (의견 보관). 저장소 오류면 그대로 실패한다 */
  push(key: string, value: string): Promise<number>
  /** 실제 KV 에 연결됐는지 (메모리면 false) */
  durable: boolean
}

const memStore = new Map<string, { value: string; expiresAt: number }>()
const memLists = new Map<string, string[]>()

function memKV(): KVLike {
  const now = () => Date.now()
  const live = (key: string) => {
    const hit = memStore.get(key)
    if (!hit) return null
    if (hit.expiresAt <= now()) {
      memStore.delete(key)
      return null
    }
    return hit
  }
  return {
    durable: false,
    async get(key) {
      return live(key)?.value ?? null
    },
    async set(key, value, ttlSeconds) {
      memStore.set(key, { value, expiresAt: now() + ttlSeconds * 1000 })
    },
    async incr(key, ttlSeconds) {
      const hit = live(key)
      const next = (hit ? Number(hit.value) || 0 : 0) + 1
      memStore.set(key, {
        value: String(next),
        expiresAt: hit ? hit.expiresAt : now() + ttlSeconds * 1000,
      })
      return next
    },
    async decr(key) {
      const hit = live(key)
      if (!hit) return 0
      const next = Math.max(0, (Number(hit.value) || 0) - 1)
      hit.value = String(next)
      return next
    },
    async push(key, value) {
      const list = memLists.get(key) ?? []
      list.push(value)
      memLists.set(key, list)
      return list.length
    },
  }
}

function upstashKV(url: string, token: string): KVLike {
  const call = async (parts: string[]): Promise<unknown> => {
    const res = await fetch(`${url}/${parts.map(encodeURIComponent).join('/')}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error(`kv ${res.status}`)
    const json = (await res.json()) as { result?: unknown }
    return json.result
  }
  return {
    durable: true,
    async get(key) {
      const r = await call(['get', key])
      return typeof r === 'string' ? r : r == null ? null : String(r)
    },
    async set(key, value, ttlSeconds) {
      await call(['set', key, value, 'EX', String(ttlSeconds)])
    },
    async incr(key, ttlSeconds) {
      const n = Number(await call(['incr', key])) || 1
      if (n === 1) await call(['expire', key, String(ttlSeconds)])
      return n
    },
    async decr(key) {
      return Number(await call(['decr', key])) || 0
    },
    async push(key, value) {
      return Number(await call(['rpush', key, value])) || 0
    },
  }
}

export function getKV(env: ServerEnv): KVLike {
  if (env.KV_REST_API_URL && env.KV_REST_API_TOKEN) {
    const kv = upstashKV(env.KV_REST_API_URL, env.KV_REST_API_TOKEN)
    const mem = memKV()
    // KV 가 일시적으로 실패하면 메모리로 이어 간다
    return {
      durable: true,
      get: (k) => kv.get(k).catch(() => mem.get(k)),
      set: (k, v, t) => kv.set(k, v, t).catch(() => mem.set(k, v, t)),
      incr: (k, t) => kv.incr(k, t).catch(() => mem.incr(k, t)),
      decr: (k) => kv.decr(k).catch(() => mem.decr(k)),
      // 의견은 메모리로 넘기면 사라지므로 넘기지 않는다
      push: (k, v) => kv.push(k, v),
    }
  }
  return memKV()
}
