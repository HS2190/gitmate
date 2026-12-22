// 화면 주소 만들기 — 조건을 주소에 담아 뒤로 가기 · 공유 · 새로 고침에도 유지한다.

import type { Ease } from './api'

export interface FindParams {
  q: string
  role: string
  /** 쓰는 방식: web · app · code 중 고른 것 (비면 조건 없음) */
  use: Ease[]
  free: boolean
  os: string[]
}

const USES: Ease[] = ['web', 'app', 'code']
const OSES = ['Mac', 'Windows']

export function findPath(p: Partial<FindParams> & { q: string; role: string }): string {
  const sp = new URLSearchParams()
  sp.set('q', p.q)
  sp.set('role', p.role)
  if (p.use?.length) sp.set('use', p.use.join(','))
  if (p.free) sp.set('free', '1')
  if (p.os?.length) sp.set('os', p.os.join(','))
  return `/find?${sp.toString()}`
}

export function readFind(search: string): FindParams {
  const sp = new URLSearchParams(search)
  return {
    q: (sp.get('q') ?? '').trim().slice(0, 80),
    role: (sp.get('role') ?? '').trim().slice(0, 20),
    use: (sp.get('use') ?? '').split(',').filter((u): u is Ease => (USES as string[]).includes(u)),
    free: sp.get('free') === '1',
    os: (sp.get('os') ?? '').split(',').filter((o) => OSES.includes(o)),
  }
}

/** 쓰는 방식 조건 → 서버에 보낼 설치 범위 */
export function easeFor(use: Ease[]): Ease | undefined {
  if (use.includes('code')) return 'code'
  if (use.length === 1 && use[0] === 'web') return 'web'
  return undefined
}

export function repoPath(slug: string, q?: string, role?: string): string {
  const sp = new URLSearchParams()
  if (q) sp.set('q', q)
  if (role) sp.set('role', role)
  const qs = sp.toString()
  return `/repo/${slug}${qs ? `?${qs}` : ''}`
}
