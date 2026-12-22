// ============================================================
// 화면 표시 형식 — 별 수, 업데이트 시점, 쓰는 방식 · 비용 · 환경 라벨.
// ============================================================

import type { Price, UseType } from './api'

export function fmtStars(n: number): string {
  if (n >= 10000) return `${Math.round(n / 1000)}k`
  if (n >= 1000) return `${(Math.round(n / 100) / 10).toString()}k`
  return String(n)
}

export function fmtUpdated(iso: string, now = Date.now()): string {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  const days = (now - t) / 86400000
  if (days <= 31) return '이번 달 업데이트'
  if (days <= 92) return '최근 3개월 안 업데이트'
  if (days <= 365) return '최근 1년 안 업데이트'
  return '1년 넘게 업데이트 없음'
}

export const USE_LABEL: Record<UseType, string> = {
  web: '웹에서 바로',
  app: '앱 설치',
  plugin: '플러그인',
  code: '코드 필요',
}

export const PRICE_LABEL: Record<Price, string> = {
  free: '무료',
  freemium: '일부 유료',
  paid: '유료',
  unknown: '',
}

const PLATFORM_ORDER = ['웹', 'Mac', 'Windows', 'Linux', 'iPhone', 'Android']

export function fmtPlatforms(list: string[], max = 3): string {
  const sorted = PLATFORM_ORDER.filter((p) => list.includes(p))
  return sorted.slice(0, max).join(' · ') + (sorted.length > max ? ' 외' : '')
}

/** 이 컴퓨터의 운영체제 (조건 칩 기본값에 씀) */
export function myOs(): 'Mac' | 'Windows' | null {
  if (typeof navigator === 'undefined') return null
  const ua = navigator.userAgent
  if (/Mac OS X|Macintosh/.test(ua) && !/iPhone|iPad/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows'
  return null
}

export function looksLikeRepoUrl(input: string): boolean {
  return /github\.com\/[^/\s]+\/[^/\s]+/i.test(input.trim())
}

export function repoSlugFromUrl(input: string): string | null {
  const m = input.trim().match(/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)\/([A-Za-z0-9._-]+)/i)
  if (!m) return null
  return `${m[1]}/${m[2].replace(/\.git$/, '')}`
}

export function fmtDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

/** 문장 안 백틱 · 대시 정리 (준비 자료 문구용) */
export function tidy(s: string): string {
  return s.replace(/`/g, '').replace(/\s*[—–]\s*/g, ', ')
}
