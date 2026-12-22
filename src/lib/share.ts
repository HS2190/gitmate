// ============================================================
// 링크 공유: 담아 둔 목록을 링크 안에 넣어 보낸다 (서버 · 로그인 없음).
// /shared?d=<base64url(JSON)>
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Price, UseType } from './api'
import type { SavedItem } from './store'

/** 링크 하나에 담는 최대 개수 (링크 길이를 메신저 · 브라우저가 받아 주는 범위로) */
export const SHARE_MAX = 20

const USE: UseType[] = ['web', 'app', 'plugin', 'code']
const PRICE: Price[] = ['free', 'freemium', 'paid', 'unknown']

export type SharedItem = Omit<SavedItem, 'savedAt'>

// [slug, name, oneLine, useType, price, platforms, query, role]
type Row = [string, string, string, string, string, string, string, string]

function toB64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

export function encodeList(items: SharedItem[]): string {
  const rows: Row[] = items.slice(0, SHARE_MAX).map((i) => [
    i.slug,
    cut(i.name, 60),
    cut(i.oneLine, 90),
    i.useType,
    i.price,
    i.platforms.join(','),
    cut(i.query, 40),
    i.role,
  ])
  return toB64Url(JSON.stringify({ v: 1, r: rows }))
}

const SLUG = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/

/** 잘못된 링크면 null */
export function decodeList(d: string | null): SharedItem[] | null {
  if (!d) return null
  try {
    const o = JSON.parse(fromB64Url(d)) as { v?: number; r?: unknown }
    if (o.v !== 1 || !Array.isArray(o.r)) return null
    const out: SharedItem[] = []
    for (const r of o.r.slice(0, SHARE_MAX)) {
      if (!Array.isArray(r) || r.length < 8 || !r.every((x) => typeof x === 'string')) continue
      const [slug, name, oneLine, useType, price, platforms, query, role] = r as Row
      if (!SLUG.test(slug)) continue
      out.push({
        slug,
        name: cut(name || slug.split('/')[1], 60),
        oneLine: cut(oneLine, 90),
        useType: USE.includes(useType as UseType) ? (useType as UseType) : 'code',
        price: PRICE.includes(price as Price) ? (price as Price) : 'unknown',
        platforms: platforms ? platforms.split(',').slice(0, 6) : [],
        query: cut(query, 40),
        role: cut(role, 10),
      })
    }
    return out.length ? out : null
  } catch {
    return null
  }
}

/** 해시 라우트 경로 → 다른 사람에게 보낼 전체 주소 */
export function absoluteUrl(path: string): string {
  return `${location.origin}${location.pathname}#${path}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 권한이 없거나 오래된 브라우저
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

/** 복사 버튼 상태: idle → done/failed → (2.5초 뒤) idle */
export function useCopy() {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = useCallback(async (text: string) => {
    const ok = await copyText(text)
    setState(ok ? 'done' : 'failed')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), 2500)
    return ok
  }, [])
  return { state, copy }
}
