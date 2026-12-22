// ============================================================
// 이 브라우저에만 저장하는 것: 내 역할, 담아 둔 자료.
// 로그인 없이 localStorage 에 둔다.
// ============================================================

import { useSyncExternalStore } from 'react'
import type { Price, UseType } from './api'

export const ROLES = ['디자이너', '기획자', '마케터', '개발자', '기타'] as const
export type Role = (typeof ROLES)[number]

const ROLE_KEY = 'gm.role'
const SAVED_KEY = 'gm.saved.v1'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* 시크릿 모드 등 */
  }
}

export function isRole(v: unknown): v is Role {
  return typeof v === 'string' && (ROLES as readonly string[]).includes(v)
}

export function getRole(): Role | null {
  const v = read(ROLE_KEY)
  return isRole(v) ? v : null
}

export function setRole(role: Role): void {
  write(ROLE_KEY, role)
}

// ---- 담아 둔 자료 ------------------------------------------------

export interface SavedItem {
  slug: string
  name: string
  oneLine: string
  useType: UseType
  price: Price
  platforms: string[]
  /** 찾을 때 적은 말 (없으면 빈 문자열) */
  query: string
  role: string
  savedAt: string
}

const listeners = new Set<() => void>()
let cache: SavedItem[] | null = null

function load(): SavedItem[] {
  if (cache) return cache
  try {
    const arr = JSON.parse(read(SAVED_KEY) ?? '[]') as unknown
    cache = Array.isArray(arr)
      ? arr.filter((x): x is SavedItem => !!x && typeof (x as SavedItem).slug === 'string')
      : []
  } catch {
    cache = []
  }
  return cache
}

function commit(next: SavedItem[]): void {
  cache = next
  write(SAVED_KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  // 다른 탭에서 바꾼 것도 반영
  window.addEventListener('storage', (e) => {
    if (e.key === SAVED_KEY) {
      cache = null
      listeners.forEach((l) => l())
    }
  })
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSaved(): SavedItem[] {
  return useSyncExternalStore(subscribe, load, load)
}

export function isSaved(slug: string): boolean {
  return load().some((s) => s.slug.toLowerCase() === slug.toLowerCase())
}

export function toggleSaved(item: Omit<SavedItem, 'savedAt'>): boolean {
  const list = load()
  const has = list.some((s) => s.slug.toLowerCase() === item.slug.toLowerCase())
  if (has) {
    commit(list.filter((s) => s.slug.toLowerCase() !== item.slug.toLowerCase()))
    return false
  }
  commit([{ ...item, savedAt: new Date().toISOString() }, ...list].slice(0, 100))
  return true
}
