// ============================================================
// Vercel Node 핸들러 공통 — 요청 읽기, 접속 IP, 응답 보내기.
// ============================================================

import { FALLBACK_STATUS, type Fallback } from './types.js'

export interface VercelReq {
  method?: string
  body?: unknown
  headers: Record<string, string | string[] | undefined>
}
export interface VercelRes {
  status(code: number): VercelRes
  setHeader(name: string, value: string): void
  json(body: unknown): void
  end(): void
}

function headerVal(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}

/**
 * 접속 IP. x-forwarded-for 의 첫 값은 위조할 수 있으므로
 * Vercel 이 채우는 x-real-ip 를 먼저 쓰고, 없으면 마지막 값을 쓴다.
 */
export function clientIp(req: VercelReq): string {
  const real = headerVal(req.headers['x-real-ip'])
  if (real && real.trim()) return real.trim()
  const raw = headerVal(req.headers['x-forwarded-for'])
  if (!raw) return 'unknown'
  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean)
  return parts.length ? parts[parts.length - 1] : 'unknown'
}

export function readBody(req: VercelReq): Record<string, unknown> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>
  if (typeof req.body === 'string') {
    try {
      const v = JSON.parse(req.body)
      return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
    } catch {
      return {}
    }
  }
  return {}
}

export function send(res: VercelRes, result: object): void {
  res.setHeader('Cache-Control', 'no-store')
  if ('fallback' in result) {
    res.status(FALLBACK_STATUS[(result as Fallback).reason]).json(result)
    return
  }
  res.status(200).json(result)
}

export function sendError(res: VercelRes): void {
  res.setHeader('Cache-Control', 'no-store')
  res.status(502).json({
    fallback: true,
    reason: 'network_error',
    message: '연결이 불안정해요. 잠시 후 다시 시도해 주세요.',
  })
}
